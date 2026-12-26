// One call: hears words, decides whether to talk, and talks. Knows nothing about networks.
import { withCutoff, type Action, type Decision, type Moment } from "./decide.ts";
import { howToHelp, promise, shift, type About, type Feedback, type Habits } from "./habits.ts";
import type { Note } from "./memory.ts";
import type { Line } from "./sarvam.ts";

export const NAME = "Tara";
const NAME_HEARD = /\b(tara|thara|taara|kara|cara)\b/i;
/** The whole utterance is a greeting or a check that somebody is there. */
const CALLING = /^(?:(?:hello|hey|hi|are you (?:still )?there|can you hear me|you there)[\s,.!?]*)+$/i;
const ARE_WE_DONE = "Nice work. Are we done, or is there more?";
const CHECK_IN = "Still here. How is it going?";
const PATTERN_CHECK_IN = "This is often where it gets hard. How is it going?";
/** A reply this soon after a check-in counts as an answer to it. */
const CHECK_IN_REPLY_MS = 60_000;
/** How long after the companion speaks the person may still be answering it. */
const REPLY_WINDOW_MS = 45_000;
/** Never keep someone waiting longer than this for the note. */
const NOTE_LIMIT_MS = 6_000;
const GOODBYE = "Good work today. Bye.";

export interface Services {
  decide(moment: Moment): Promise<Decision>;
  confirmsDone(heard: string): Promise<boolean>;
  chat(system: string, lines: Line[]): Promise<string>;
  speak(text: string): Promise<Buffer>;
  writeNote(task: string, lines: Line[]): Promise<Note | undefined>;
  whatAbout(heard: string): Promise<About>;
}
export type ToBrowser =
  | { type: "heard"; text: string; action: Action; why: string }
  | { type: "partial"; text: string }
  | { type: "say"; text: string }
  | { type: "stop" }
  | { type: "note"; done: string; next: string }
  | { type: "report"; stuckAt?: number | undefined; checkIns: number; useful: number; feedback?: Feedback | undefined }
  | { type: "ended"; minutes: number; finished: boolean }
  | { type: "error"; message: string };
export interface Browser {
  send(message: ToBrowser): void;
  audio(sound: Buffer): void;
}

const remembered = (note: Note): string =>
  [note.done && `Last time they finished: "${note.done}".`, note.next && `Last time they stopped at: "${note.next}".`]
    .filter(Boolean)
    .join(" ");

export const instructions = (task: string, minutes: number, note?: Note, habits?: Habits): string =>
  `You are ${NAME}, a calm voice on a phone call who keeps someone company while they do this task: "${task}".
They have been at it for ${minutes < 1 ? "less than a minute" : minutes === 1 ? "one minute" : `${minutes} minutes`}.${note ? `\n${remembered(note)}` : ""}${howToHelp(habits?.helps)}
Reply in one or two short spoken sentences, under 25 words in total. Plain English, no lists, no emoji.
If they are stuck, give one very small next step they can do in two minutes. Never do the task for them.
You only hear them. Never claim to see anything. If they say you talk too much, agree briefly and go quiet.`;

const words = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];

/** True when the microphone probably picked up the companion's own voice. */
export function isEcho(heard: string, saying: string): boolean {
  const spoken = new Set(words(saying));
  const list = words(heard);
  return list.length > 0 && list.filter((w) => spoken.has(w)).length / list.length >= 0.8;
}

export class Call {
  #lines: Line[] = [];
  #lastSaid = "";
  #asked = "";
  #opening = "";
  #spokeAt = 0;
  #saying = "";
  #turn = 0;
  #askedDone = false;
  #ending = false;
  #ended = false;
  #paused = false;
  #timer: NodeJS.Timeout | undefined;
  #started: number;
  #task: string;
  #services: Services;
  #browser: Browser;
  #habits: Habits;
  #usualCheckIn: number;
  #minuteMs: number;
  #patternTimer: NodeJS.Timeout | undefined;
  #heardAt = 0;
  #checkedAt = -Infinity;
  #checkIns = 0;
  #useful = 0;
  #stuckAt: number | undefined;
  #feedback: Feedback | undefined;
  #note: Note | undefined;
  #now: () => number;

  constructor(
    task: string,
    services: Services,
    browser: Browser,
    {
      habits = { checkIn: 8 },
      now = Date.now,
      note,
      minuteMs = 60_000,
    }: { habits?: Habits; now?: () => number; note?: Note | undefined; minuteMs?: number } = {},
  ) {
    this.#task = task;
    this.#services = services;
    this.#browser = browser;
    this.#habits = { ...habits };
    this.#usualCheckIn = habits.checkIn;
    this.#minuteMs = minuteMs;
    this.#now = now;
    this.#note = note;
    this.#started = now();
  }

  get minutes(): number {
    return Math.floor((this.#now() - this.#started) / 60_000);
  }
  get ended(): boolean {
    return this.#ended;
  }

  /** Opens the call with one small first step, from where the last call stopped if there was one. */
  async begin(): Promise<void> {
    this.#opening = this.#note
      ? `I'm back to this: ${this.#task}. Remind me in a few words where I stopped, then give me one tiny step to carry on.`
      : `I'm about to start: ${this.#task}. Give me one tiny first step.`;
    this.#asked = this.#opening;
    const { stuckAt } = this.#habits;
    if (stuckAt) this.#patternTimer = setTimeout(() => this.#checkPattern(), (stuckAt - 1) * this.#minuteMs);
    await this.#answer();
  }

  partial(text: string): void {
    if (this.#ending || this.#paused) return;
    if (this.#saying) {
      if (isEcho(text, this.#saying)) return;
      this.#hush();
    }
    this.#browser.send({ type: "partial", text });
  }

  async heard(text: string): Promise<void> {
    if (this.#ending || this.#paused) return;
    if (this.#saying && isEcho(text, this.#saying)) return;
    this.#heardAt = this.#now();
    this.#resetTimer();
    try {
      if (this.#askedDone) {
        this.#askedDone = false;
        if (await this.#services.confirmsDone(text)) {
          this.#browser.send({ type: "heard", text, action: "finish", why: "You said you're done" });
          return await this.end(GOODBYE, true);
        }
      }
      const decision = await this.#services.decide({
        task: this.#task,
        minute: this.minutes,
        before: this.#lastSaid,
        heard: text,
        asked: this.#now() - this.#spokeAt < REPLY_WINDOW_MS ? this.#asked : undefined,
      });
      if (this.#ending || this.#paused) return;
      const named = NAME_HEARD.test(text) || CALLING.test(text.trim());
      let action = withCutoff(decision);
      if (action === "quiet" && named) action = "speak";
      const about = action === "speak" ? await this.#learnFrom(text) : "other";
      if (this.#ending || this.#paused) return;
      const feedback = about === "less" || about === "more" ? about : undefined;
      const why = {
        quiet: "Didn't sound meant for me",
        speak: feedback ? "You told me how often to check in" : named ? "You called me" : decision.choice === "speak" ? "Sounded like you needed me" : "You were answering me",
        finish: "Sounded like you're finishing",
      }[action];
      this.#browser.send({ type: "heard", text, action, why });
      this.#remember({ role: "user", content: text });
      if (action === "speak") {
        this.#asked = text;
        if (this.#now() - this.#checkedAt < CHECK_IN_REPLY_MS) {
          this.#useful++;
          this.#checkedAt = -Infinity;
        }
        if (feedback) await this.#say(promise(this.#usualCheckIn, feedback));
        else await this.#answer();
      }
      if (action === "finish") {
        this.#askedDone = true; // never hang up without asking
        await this.#say(ARE_WE_DONE);
      }
    } catch (error) {
      this.#fail(error);
    }
  }

  /** The browser finished playing the last sentence. */
  played(): void {
    this.#saying = "";
    this.#spokeAt = this.#now();
    this.#resetTimer();
  }

  pause(paused: boolean): void {
    this.#paused = paused;
    if (paused) {
      this.#hush();
      clearTimeout(this.#timer);
    } else this.#resetTimer();
  }

  /** Says goodbye if asked to, hands the browser a note for next time, and ends. */
  async end(goodbye?: string, finished = false): Promise<void> {
    if (this.#ending) return;
    this.#ending = true;
    this.#stopTimers();
    const writing = this.#writeNote();
    if (goodbye) await this.#say(goodbye).catch(() => undefined);
    this.#ended = true;
    this.#turn++;
    const note = await writing;
    if (note) this.#browser.send({ type: "note", ...note });
    this.#browser.send({
      type: "report",
      stuckAt: this.#stuckAt,
      checkIns: this.#checkIns,
      useful: this.#useful,
      feedback: this.#feedback,
    });
    this.#browser.send({ type: "ended", minutes: this.minutes, finished });
  }

  /** The browser is gone, so there is nobody to keep a note. */
  drop(): void {
    this.#ending = true;
    this.#ended = true;
    this.#turn++;
    this.#stopTimers();
  }

  #stopTimers(): void {
    clearTimeout(this.#timer);
    clearTimeout(this.#patternTimer);
  }

  /** Notices when someone gets stuck, or wants more or less company. */
  async #learnFrom(text: string): Promise<About> {
    const minute = this.minutes;
    const about = await this.#services.whatAbout(text).catch((): About => "other");
    if (about === "stuck" && minute >= 2) this.#stuckAt ??= minute;
    if (about === "less" || about === "more") {
      this.#feedback = about;
      this.#habits.checkIn = shift(this.#usualCheckIn, about); // one step per call, and the last word counts
      this.#resetTimer();
    }
    return about;
  }

  #checkPattern(): void {
    const quietFor = this.#now() - Math.max(this.#heardAt, this.#spokeAt);
    if (this.#ending || this.#paused || this.#feedback === "less" || quietFor < this.#minuteMs) return;
    this.#checkIn(PATTERN_CHECK_IN);
  }

  #checkIn(text: string): void {
    this.#checkIns++;
    this.#checkedAt = this.#now();
    this.#asked = "";
    this.#say(text).catch((error: unknown) => this.#fail(error));
  }

  async #writeNote(): Promise<Note | undefined> {
    let limit: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        this.#services.writeNote(this.#task, this.#lines),
        new Promise<undefined>((resolve) => {
          limit = setTimeout(() => resolve(undefined), NOTE_LIMIT_MS);
        }),
      ]);
    } catch (error) {
      console.error("No note this time:", error instanceof Error ? error.message : error);
      return undefined;
    } finally {
      clearTimeout(limit);
    }
  }

  async #answer(): Promise<void> {
    const turn = ++this.#turn;
    const system = instructions(this.#task, this.minutes, this.#note, this.#habits);
    const text = await this.#services.chat(system, [
      { role: "user", content: this.#opening || `I'm doing this: ${this.#task}.` },
      ...this.#lines.slice(-20),
    ]);
    if (turn === this.#turn) await this.#say(text);
  }

  async #say(text: string): Promise<void> {
    const turn = ++this.#turn;
    const sound = await this.#services.speak(text);
    if (turn !== this.#turn || this.#ended || this.#paused) return;
    this.#saying = text;
    this.#lastSaid = text;
    this.#spokeAt = this.#now();
    this.#remember({ role: "assistant", content: text });
    this.#browser.send({ type: "say", text });
    this.#browser.audio(sound);
  }

  #hush(): void {
    this.#turn++;
    this.#saying = "";
    this.#browser.send({ type: "stop" });
  }

  #remember(line: Line): void {
    this.#lines.push(line);
    this.#lines = this.#lines.slice(-80);
  }

  #resetTimer(): void {
    clearTimeout(this.#timer);
    if (this.#ending || this.#paused) return;
    this.#timer = setTimeout(() => this.#checkIn(CHECK_IN), this.#habits.checkIn * this.#minuteMs);
  }

  #fail(error: unknown): void {
    console.error("Call problem:", error instanceof Error ? error.message : error);
    this.#browser.send({ type: "error", message: "I missed that. Say it once more?" });
  }
}
