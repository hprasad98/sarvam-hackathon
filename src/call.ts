// One call: hears words, decides whether to talk, and talks. Knows nothing about networks.
import { withCutoff, type Action, type Decision, type Moment } from "./decide.ts";
import type { Note } from "./memory.ts";
import type { Line } from "./sarvam.ts";

export const NAME = "Tara";
const NAME_HEARD = /\b(tara|thara|taara)\b/i;
/** The whole utterance is a greeting or a check that somebody is there. */
const CALLING = /^(?:(?:hello|hey|hi|are you (?:still )?there|can you hear me|you there)[\s,.!?]*)+$/i;
const ARE_WE_DONE = "Nice work. Are we done, or is there more?";
const CHECK_IN = "Still here. How is it going?";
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
}
export type ToBrowser =
  | { type: "heard"; text: string; action: Action; why: string }
  | { type: "partial"; text: string }
  | { type: "say"; text: string }
  | { type: "stop" }
  | { type: "note"; done: string; next: string }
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

export const instructions = (task: string, minutes: number, note?: Note): string =>
  `You are ${NAME}, a calm voice on a phone call who keeps someone company while they do this task: "${task}".
They have been at it for ${minutes < 1 ? "less than a minute" : minutes === 1 ? "one minute" : `${minutes} minutes`}.${note ? `\n${remembered(note)}` : ""}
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
  #checkInMs: number;
  #note: Note | undefined;
  #now: () => number;

  constructor(
    task: string,
    services: Services,
    browser: Browser,
    { checkInMs = 8 * 60_000, now = Date.now, note }: { checkInMs?: number; now?: () => number; note?: Note | undefined } = {},
  ) {
    this.#task = task;
    this.#services = services;
    this.#browser = browser;
    this.#checkInMs = checkInMs;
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
      const why = {
        quiet: "Didn't sound meant for me",
        speak: named ? "You called me" : decision.choice === "speak" ? "Sounded like you needed me" : "You were answering me",
        finish: "Sounded like you're finishing",
      }[action];
      this.#browser.send({ type: "heard", text, action, why });
      this.#remember({ role: "user", content: text });
      if (action === "speak") {
        this.#asked = text;
        await this.#answer();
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
    clearTimeout(this.#timer);
    const writing = this.#writeNote();
    if (goodbye) await this.#say(goodbye).catch(() => undefined);
    this.#ended = true;
    this.#turn++;
    const note = await writing;
    if (note) this.#browser.send({ type: "note", ...note });
    this.#browser.send({ type: "ended", minutes: this.minutes, finished });
  }

  /** The browser is gone, so there is nobody to keep a note. */
  drop(): void {
    this.#ending = true;
    this.#ended = true;
    this.#turn++;
    clearTimeout(this.#timer);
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
    const system = instructions(this.#task, this.minutes, this.#note);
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
    this.#timer = setTimeout(() => void this.#say(CHECK_IN).catch((error) => this.#fail(error)), this.#checkInMs);
  }

  #fail(error: unknown): void {
    console.error("Call problem:", error instanceof Error ? error.message : error);
    this.#browser.send({ type: "error", message: "I missed that. Say it once more?" });
  }
}
