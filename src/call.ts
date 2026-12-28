// One call: hears words, decides whether to talk, and talks. Knows nothing about networks.
import { onlyGrumbles, withCutoff, type Action, type Decision, type Moment } from "./decide.ts";
import { shift, type About, type Feedback, type Habits, type Heard } from "./habits.ts";
import type { Booked, When } from "./later.ts";
import { instructions, languages, type Language } from "./language.ts";
import type { Note } from "./memory.ts";
import type { Prepared } from "./prepare.ts";
import type { Line } from "./sarvam.ts";
import type { Seen } from "./watch.ts";

/** A reply this soon after a check-in counts as an answer to it. */
const CHECK_IN_REPLY_MS = 60_000;
/** How long after the companion speaks the person may still be answering it. */
const REPLY_WINDOW_MS = 45_000;
/** He looks at what was muttered in this time, and offers help twice a call at most, well apart. */
const MUTTERS_MS = 4 * 60_000;
const OFFERS = 2;
const OFFERS_APART_MS = 5 * 60_000;
/** In minutes: how long a pause he waits for, so nobody is talked over. */
const PAUSE = 0.1;
const plain = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
const sentences = (text: string): string[] => (text.match(/[^.!?।]+[.!?।]*/g) ?? []).map((one) => plain(one) + (one.includes("?") ? "?" : "")).filter((one) => one.length > 1);

/** Says the same thing as before, or asks the same question again. */
export function repeats(text: string, before: string[]): boolean {
  const asked = new Set(before.flatMap(sentences).filter((one) => one.endsWith("?")));
  return before.some((old) => plain(old) === plain(text)) || sentences(text).some((one) => asked.has(one));
}

/** Never keep someone waiting longer than this for the note. */
const NOTE_LIMIT_MS = 6_000;
/** A blank in what was prepared. He once read one out. */
const BLANK = /_{2,}/g;
/** Short, because the end screen waits for it. */
const REPEATS_LIMIT_MS = 1500;

export interface Services {
  decide(moment: Moment): Promise<Decision>;
  confirmsDone(heard: string, task: string): Promise<boolean>;
  stopsEarly(task: string, said: string[]): Promise<boolean>;
  chat(system: string, lines: Line[]): Promise<string>;
  speak(text: string): Promise<Buffer>;
  writeNote(task: string, lines: Line[]): Promise<Note | undefined>;
  repeats(task: string): Promise<boolean>;
  /** `before` is what he said last. */
  whatAbout(heard: string, task: string, before: string): Promise<Heard>;
  nameTask(heard: string): Promise<string>;
  watch(task: string, muttered: string[]): Promise<Seen>;
  tookOffer(offer: string, heard: string): Promise<boolean>;
  /** The time they asked to be called, if they gave one. */
  when(heard: string): Promise<When | undefined>;
  /** Asks the browser to book the call. */
  book(when: When): Promise<Booked | undefined>;
}
export type ToBrowser =
  | { type: "heard"; text: string; action: Action; why: string }
  | { type: "partial"; text: string }
  | { type: "noticed"; why: string }
  | { type: "say"; text: string }
  | { type: "task"; task: string }
  | { type: "stop" }
  | { type: "note"; done: string; next: string }
  | { type: "report"; stuckAt?: number | undefined; checkIns: number; useful: number; feedback?: Feedback | undefined }
  | { type: "ended"; minutes: number; finished: boolean; repeats?: boolean; cost?: number }
  | { type: "error"; message: string };
export interface Browser {
  send(message: ToBrowser): void;
  audio(sound: Buffer): void;
}

const words = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{M}\p{N}\u200c\u200d']+/gu) ?? [];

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
  /** What they said that sounded like the end. */
  #lastWords = "";
  #ending = false;
  #ended = false;
  #paused = false;
  #timer: NodeJS.Timeout | undefined;
  #started: number;
  /** When they moved to the task they are on now. */
  #taskSince: number;
  #task: string;
  #services: Services;
  #browser: Browser;
  #habits: Habits;
  #language: Language;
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
  /** They asked him to speak only when called. For this call only. */
  #silent = false;
  #prepared: Prepared | undefined;
  /** Each is mentioned once at most. */
  #wins: string[];
  #muttered: { at: number; text: string }[] = [];
  #driftingSince: number | undefined;
  #offer = "";
  #offers = 0;
  #offeredAt = -Infinity;
  /** He asked what time to call. `leaving` means they were ending the call. */
  #askedWhen: { leaving: boolean } | undefined;
  #pauseTimer: NodeJS.Timeout | undefined;
  #now: () => number;

  constructor(
    task: string,
    services: Services,
    browser: Browser,
    {
      habits = { checkIn: 8 },
      now = Date.now,
      note,
      prepared,
      wins = [],
      minuteMs = 60_000,
      language = languages.en,
    }: { language?: Language; habits?: Habits; now?: () => number; note?: Note | undefined; prepared?: Prepared | undefined; wins?: string[]; minuteMs?: number } = {},
  ) {
    this.#task = task;
    this.#services = services;
    this.#browser = browser;
    this.#habits = { ...habits };
    this.#usualCheckIn = habits.checkIn;
    this.#minuteMs = minuteMs;
    this.#language = language;
    this.#now = now;
    this.#note = note;
    this.#prepared = prepared;
    this.#wins = [...wins];
    this.#started = this.#taskSince = now();
  }

  get minutes(): number {
    return Math.floor((this.#now() - this.#started) / 60_000);
  }
  get ended(): boolean {
    return this.#ended;
  }

  /** Opens the call with one small first step: where the last call stopped, or what was prepared for it. */
  async begin(): Promise<void> {
    this.#opening = this.#language.opening(this.#task, Boolean(this.#note), this.#prepared?.first) + (this.#note?.done && !this.#prepared?.first ? ` ${this.#language.carryOn}` : "");
    this.#asked = this.#opening;
    const { stuckAt } = this.#habits;
    if (stuckAt) this.#patternTimer = setTimeout(() => this.#checkPattern(), (stuckAt - 1) * this.#minuteMs);
    // A note already reminds them of last time.
    await this.#answer(this.#note ? undefined : this.#wins.shift());
  }

  partial(text: string): void {
    if (this.#ending || this.#paused) return;
    clearTimeout(this.#pauseTimer);
    if (this.#saying) {
      if (isEcho(text, this.#saying)) return;
      this.#hush();
    }
    this.#browser.send({ type: "partial", text });
  }

  async heard(text: string): Promise<void> {
    let notDone = false;
    if (this.#ending || this.#paused) return;
    if (this.#saying && isEcho(text, this.#saying)) return;
    this.#heardAt = this.#now();
    clearTimeout(this.#pauseTimer);
    this.#resetTimer();
    try {
      const { leaving } = (this.#now() - this.#spokeAt < CHECK_IN_REPLY_MS && this.#askedWhen) || {};
      this.#askedWhen = undefined;
      if (leaving !== undefined) {
        const when = await this.#services.when(text).catch(() => undefined);
        if (this.#ending || this.#paused) return;
        if (when) {
          this.#noteRequest(text, false); // the time isn't work that is left
          return await this.#callLater(when, leaving);
        }
      }
      if (this.#askedDone) {
        this.#askedDone = false;
        const [done, early, wish] = await Promise.all([
          this.#services.confirmsDone(text, this.#task),
          this.#services.stopsEarly(this.#task, [this.#lastWords, text]).catch(() => true), // unsure, so nothing is called finished
          this.#services.whatAbout(text, this.#task, "").catch(() => undefined),
        ]);
        if (done && wish?.later) {
          this.#noteRequest(text);
          return await this.#wantsCall(text, true, leaving !== undefined);
        }
        if (done) {
          this.#browser.send({ type: "heard", text, action: "finish", why: early ? "You're stopping for now" : "You said you're done" });
          return await this.end(early ? this.#language.stopHere : this.#language.goodbye, !early);
        }
        notDone = true;
      }
      const deciding = this.#services.decide({
        task: this.#task,
        minute: this.minutes,
        before: this.#lastSaid,
        heard: text,
        asked: !this.#silent && this.#now() - this.#spokeAt < REPLY_WINDOW_MS ? this.#asked : undefined,
      });
      const offer = this.#now() - this.#spokeAt < CHECK_IN_REPLY_MS ? this.#offer : "";
      const [decision, { about, switched, later, finished, stepDone, elsewhere, hush, leaves }, took] = await Promise.all([
        deciding,
        this.#services.whatAbout(text, this.#task, this.#lastSaid).catch((): Heard => ({ about: "other", switched: false })),
        offer ? this.#services.tookOffer(offer, text).catch(() => false) : false,
      ]);
      if (this.#ending || this.#paused) return;
      if (later) {
        this.#noteRequest(text);
        return await this.#wantsCall(text, withCutoff(decision) === "finish", leaving !== undefined);
      }
      if (finished) {
        this.#browser.send({ type: "heard", text, action: "finish", why: "You said you're done" });
        return await this.done();
      }
      if (hush) {
        this.#silent = true;
        clearTimeout(this.#timer);
        this.#browser.send({ type: "heard", text, action: "speak", why: "You told me how often to check in" });
        this.#remember({ role: "user", content: text });
        return await this.#say(this.#language.untilCalled);
      }
      const feedback = about === "less" || about === "more" ? about : undefined;
      if (feedback === "more") this.#silent = false;
      const named = this.#language.name.test(text) || this.#language.calling.test(text.trim());
      let action = withCutoff(decision);
      if (action === "finish" && notDone) action = "speak"; // he asked a moment ago, so not again
      if (action === "quiet" && (named || feedback || took)) action = "speak";
      if (stepDone && !named && !this.#silent) action = "speak"; // he asked for it, so he has the next one
      const others = action === "speak" && Boolean(elsewhere) && !named && !feedback && !took;
      if (others) action = "quiet"; // somebody in the room, even just after he spoke
      if (leaves && !notDone) action = "finish"; // even when a step is done too
      if (this.#silent && !named && !feedback && !leaves) action = "quiet"; // he promised
      const grumbles = action === "speak" && !named && !feedback && !took && !stepDone && onlyGrumbles(decision);
      if (grumbles) action = "quiet"; // he asks before giving advice
      if (action === "speak") this.#learnFrom(took && !feedback ? "stuck" : about);
      const why = {
        quiet: grumbles ? "Sounded like grumbling, not a question" : "Didn't sound meant for me",
        speak: feedback ? "You told me how often to check in" : named ? "You called me" : took ? "You said yes to my offer" : stepDone ? "You finished the step" : decision.choice !== "quiet" ? "Sounded like you needed me" : "You were answering me",
        finish: "Sounded like you're finishing",
      }[action];
      this.#browser.send({ type: "heard", text, action, why });
      if (switched && action !== "finish") await this.#switchTask(text);
      this.#remember({ role: "user", content: text });
      if (grumbles && this.#mayOffer()) return this.#offerHelp(this.#language.oneStep, "You sounded fed up, so I asked first");
      if (action === "quiet") return await this.#watch(text);
      this.#muttered = [];
      this.#driftingSince = undefined;
      if (action === "speak") {
        this.#asked = text;
        if (this.#now() - this.#checkedAt < CHECK_IN_REPLY_MS) {
          this.#useful++;
          this.#checkedAt = -Infinity;
        }
        if (feedback) await this.#say(this.#language.promise(this.#usualCheckIn, this.#habits.checkIn, feedback));
        else await this.#answer(took || about === "stuck" ? this.#wins.shift() : undefined, stepDone);
      }
      if (action === "finish") {
        this.#lastWords = text;
        // "Nice work, are we done?" sounds deaf to somebody who has to go.
        this.#askedDone = true; // never hang up without asking
        await this.#say(leaves ? this.#language.stopNow : this.#language.areWeDone);
      }
    } catch (error) {
      this.#fail(error);
    }
  }

  #noteRequest(text: string, keep = true): void {
    this.#browser.send({ type: "heard", text, action: "speak", why: "Sounded like you needed me" });
    if (keep) this.#remember({ role: "user", content: text });
    this.#asked = text;
  }

  /** "Call me later": asks for the time once, if they didn't give one. */
  async #wantsCall(text: string, leaving: boolean, askedAlready: boolean): Promise<void> {
    const when = await this.#services.when(text).catch(() => undefined);
    if (this.#ending || this.#paused) return;
    if (when || askedAlready) return await this.#callLater(when, leaving);
    this.#askedWhen = { leaving };
    await this.#say(this.#language.askWhen);
  }

  /** Promises a call only once it is really booked. Then this call is over: asking for a later one means they are going. */
  async #callLater(when: When | undefined, leaving: boolean): Promise<void> {
    const booked = when && (await this.#services.book(when).catch(() => undefined));
    if (this.#ending) return;
    const line = booked ? this.#language.willCall(booked.time, booked.reaches) : this.#language.cantCall;
    if (booked || leaving) await this.end(line);
    else await this.#say(line);
  }

  /** Follows the person to a new task, and leaves the talk about the old one behind. */
  async #switchTask(text: string): Promise<void> {
    const task = await this.#services.nameTask(text).catch(() => "");
    if (!task || this.#ending) return;
    this.#task = task;
    this.#taskSince = this.#now();
    this.#note = undefined;
    this.#prepared = undefined;
    this.#lines = [];
    this.#muttered = [];
    this.#driftingSince = undefined;
    this.#opening = this.#language.opening(task, false);
    this.#browser.send({ type: "task", task });
  }

  /** One mutter says little, a few together can show that somebody needs help they didn't ask for. */
  async #watch(text: string): Promise<void> {
    if (this.#hushed || this.#offers >= OFFERS) return;
    const heardAt = this.#heardAt;
    this.#muttered = [...this.#muttered.filter(({ at }) => heardAt - at < MUTTERS_MS), { at: heardAt, text }].slice(-5);
    const seen = await this.#services.watch(this.#task, this.#muttered.map((mutter) => mutter.text)).catch((): Seen => "fine");
    if (this.#ending || this.#paused || this.#heardAt !== heardAt) return;
    this.#driftingSince = seen === "drifting" ? (this.#driftingSince ?? heardAt) : undefined;
    if (this.#now() - this.#offeredAt < OFFERS_APART_MS) return;
    if (this.#driftingSince !== undefined) {
      // Counted from when they drifted, so laughing at a video doesn't keep him away.
      const minutes = Math.max(2, this.#habits.checkIn * 0.4) - (heardAt - this.#driftingSince) / 60_000;
      clearTimeout(this.#timer);
      this.#timer = setTimeout(() => this.#offerHelp(this.#language.comeBack, "You seemed to drift away"), Math.max(PAUSE, minutes) * this.#minuteMs);
    }
    if (seen === "struggling" && this.#muttered.length > 1) {
      this.#pauseTimer = setTimeout(() => this.#offerHelp(this.#language.oneStep, "You sounded stuck, though you didn't ask"), PAUSE * this.#minuteMs);
    }
  }

  /** No offers and no reminders. */
  get #hushed(): boolean {
    return this.#silent || this.#feedback === "less";
  }

  #mayOffer(): boolean {
    return !this.#hushed && this.#offers < OFFERS && this.#now() - this.#offeredAt >= OFFERS_APART_MS;
  }

  #offerHelp(offer: string, why: string): void {
    if (this.#ending || this.#paused) return;
    this.#offers++;
    this.#offeredAt = this.#now();
    this.#offer = offer;
    this.#muttered = [];
    this.#driftingSince = undefined;
    this.#browser.send({ type: "noticed", why });
    this.#checkIn(offer);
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
      this.#stopWaiting();
    } else this.#resetTimer();
  }

  /** They said the whole task is done, or pressed Done. No more questions. */
  async done(): Promise<void> {
    if (this.#ending) return;
    this.#hush();
    await this.end(this.#language.goodbye, true);
  }

  /** Says goodbye if asked to, hands the browser a note for next time, and ends. */
  async end(goodbye?: string, finished = false): Promise<void> {
    if (this.#ending) return;
    this.#ending = true;
    this.#stopTimers();
    const writing = this.#writeNote();
    const tomorrow = finished ? this.#repeats() : false;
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
    this.#browser.send({ type: "ended", minutes: this.minutes, finished, repeats: await tomorrow });
  }

  /** The browser is gone, so there is nobody to keep a note. */
  drop(): void {
    this.#ending = true;
    this.#ended = true;
    this.#turn++;
    this.#stopTimers();
  }

  #stopWaiting(): void {
    clearTimeout(this.#timer);
    clearTimeout(this.#pauseTimer);
    this.#driftingSince = undefined;
  }

  #stopTimers(): void {
    this.#stopWaiting();
    clearTimeout(this.#patternTimer);
  }

  /** Notices when someone gets stuck, or wants more or less company. */
  #learnFrom(about: About): void {
    const minute = this.minutes;
    if (about === "stuck" && minute >= 2) this.#stuckAt ??= minute;
    if (about === "less" || about === "more") {
      this.#feedback = about;
      this.#habits.checkIn = shift(this.#usualCheckIn, about); // one step per call, and the last word counts
      this.#resetTimer();
    }
  }

  #checkPattern(): void {
    const quietFor = this.#now() - Math.max(this.#heardAt, this.#spokeAt);
    if (this.#ending || this.#paused || this.#hushed || quietFor < this.#minuteMs) return;
    this.#checkIn(this.#language.hardMoment);
  }

  #checkIn(text: string): void {
    this.#checkIns++;
    this.#checkedAt = this.#now();
    this.#asked = "";
    this.#say(text).catch((error: unknown) => this.#fail(error));
  }

  /** Not tied to the note: on a silent call there is nothing to note, so it is ready at once. */
  async #repeats(): Promise<boolean> {
    let limit: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        this.#services.repeats(this.#task),
        new Promise<boolean>((resolve) => {
          limit = setTimeout(() => resolve(false), REPEATS_LIMIT_MS);
        }),
      ]);
    } catch {
      return false;
    } finally {
      clearTimeout(limit);
    }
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

  async #answer(win?: string, stepDone = false): Promise<void> {
    const turn = ++this.#turn;
    const system = instructions(this.#language, { task: this.#task, minutes: Math.floor((this.#now() - this.#taskSince) / 60_000), note: this.#note, helps: this.#habits.helps, prepared: this.#prepared?.lines }).replace(BLANK, "…");
    const lines: Line[] = [{ role: "user", content: this.#opening.replace(BLANK, "…") || `I'm doing this: ${this.#task}.` }, ...this.#lines.slice(-12)];
    const last = lines.pop();
    if (last) lines.push({ ...last, content: last.content + (win ? this.#language.remind(win) : stepDone ? this.#language.stepDone : "") });
    let text = this.#language.tidy(await this.#services.chat(system, lines));
    const before = this.#lines.flatMap((line) => (line.role === "assistant" ? [line.content] : [])).slice(-4);
    const again = lines.at(-1);
    if (again && turn === this.#turn && repeats(text, before)) {
      text = this.#language.tidy(await this.#services.chat(system, [...lines.slice(0, -1), { ...again, content: `${again.content} (${this.#language.sayNew.trim()})` }]));
    }
    if (turn === this.#turn) await this.#say(text.replace(BLANK, "…"));
  }

  async #say(text: string): Promise<void> {
    const turn = ++this.#turn;
    const sound = await this.#services.speak(text);
    if (turn !== this.#turn || this.#ended || this.#paused) return;
    this.#saying = text;
    this.#lastSaid = text;
    if (text !== this.#offer) this.#offer = "";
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
    if (this.#ending || this.#paused || this.#silent) return;
    this.#timer = setTimeout(() => this.#checkIn(this.#checkIns % 2 ? this.#language.checkAgain : this.#language.checkIn), this.#habits.checkIn * this.#minuteMs);
  }

  #fail(error: unknown): void {
    console.error("Call problem:", error instanceof Error ? error.message : error);
    this.#browser.send({ type: "error", message: "I missed that. Say it once more?" });
  }
}
