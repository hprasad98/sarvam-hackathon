// One call: hears words, decides whether to talk, and talks. Knows nothing about networks.
import { withCutoff, type Action, type Decision, type Moment } from "./decide.ts";
import type { Line } from "./sarvam.ts";

export const NAME = "Tara";
const NAME_HEARD = /\b(tara|thara|taara)\b/i;
/** The whole utterance is a greeting or a check that somebody is there. */
const CALLING = /^(?:(?:hello|hey|hi|are you (?:still )?there|can you hear me|you there)[\s,.!?]*)+$/i;
const ARE_WE_DONE = "Nice work. Are we done, or is there more?";
const CHECK_IN = "Still here. How is it going?";
/** How long after the companion speaks the person may still be answering it. */
const REPLY_WINDOW_MS = 45_000;
const GOODBYE = "Good work today. Bye.";

export interface Services {
  decide(moment: Moment): Promise<Decision>;
  confirmsDone(heard: string): Promise<boolean>;
  chat(system: string, lines: Line[]): Promise<string>;
  speak(text: string): Promise<Buffer>;
}
export type ToBrowser =
  | { type: "heard"; text: string; action: Action; why: string }
  | { type: "partial"; text: string }
  | { type: "say"; text: string }
  | { type: "stop" }
  | { type: "ended"; minutes: number }
  | { type: "error"; message: string };
export interface Browser {
  send(message: ToBrowser): void;
  audio(sound: Buffer): void;
}

export const instructions = (task: string, minutes: number): string =>
  `You are ${NAME}, a calm voice on a phone call who keeps someone company while they do this task: "${task}".
They have been at it for ${minutes < 1 ? "less than a minute" : minutes === 1 ? "one minute" : `${minutes} minutes`}.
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
  #spokeAt = 0;
  #saying = "";
  #turn = 0;
  #askedDone = false;
  #ended = false;
  #paused = false;
  #timer: NodeJS.Timeout | undefined;
  #started: number;
  #task: string;
  #services: Services;
  #browser: Browser;
  #checkInMs: number;
  #now: () => number;

  constructor(
    task: string,
    services: Services,
    browser: Browser,
    { checkInMs = 8 * 60_000, now = Date.now }: { checkInMs?: number; now?: () => number } = {},
  ) {
    this.#task = task;
    this.#services = services;
    this.#browser = browser;
    this.#checkInMs = checkInMs;
    this.#now = now;
    this.#started = now();
  }

  get minutes(): number {
    return Math.floor((this.#now() - this.#started) / 60_000);
  }
  get ended(): boolean {
    return this.#ended;
  }

  /** Opens the call with one small first step. */
  async begin(): Promise<void> {
    this.#asked = `I'm about to start: ${this.#task}. Give me one tiny first step.`;
    this.#lines.push({ role: "user", content: this.#asked });
    await this.#answer();
  }

  partial(text: string): void {
    if (this.#ended || this.#paused) return;
    if (this.#saying) {
      if (isEcho(text, this.#saying)) return;
      this.#hush();
    }
    this.#browser.send({ type: "partial", text });
  }

  async heard(text: string): Promise<void> {
    if (this.#ended || this.#paused) return;
    if (this.#saying && isEcho(text, this.#saying)) return;
    this.#resetTimer();
    try {
      if (this.#askedDone) {
        this.#askedDone = false;
        if (await this.#services.confirmsDone(text)) {
          this.#browser.send({ type: "heard", text, action: "finish", why: "You said you're done" });
          return await this.end(GOODBYE);
        }
      }
      const decision = await this.#services.decide({
        task: this.#task,
        minute: this.minutes,
        before: this.#lastSaid,
        heard: text,
        asked: this.#now() - this.#spokeAt < REPLY_WINDOW_MS ? this.#asked : undefined,
      });
      if (this.#ended || this.#paused) return;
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

  async end(goodbye?: string): Promise<void> {
    if (this.#ended) return;
    if (goodbye) await this.#say(goodbye).catch(() => undefined);
    this.#ended = true;
    this.#turn++;
    clearTimeout(this.#timer);
    this.#browser.send({ type: "ended", minutes: this.minutes });
  }

  async #answer(): Promise<void> {
    const turn = ++this.#turn;
    const text = await this.#services.chat(instructions(this.#task, this.minutes), this.#lines);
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
    this.#lines = this.#lines.slice(-20);
  }

  #resetTimer(): void {
    clearTimeout(this.#timer);
    if (this.#ended || this.#paused) return;
    this.#timer = setTimeout(() => void this.#say(CHECK_IN).catch((error) => this.#fail(error)), this.#checkInMs);
  }

  #fail(error: unknown): void {
    console.error("Call problem:", error instanceof Error ? error.message : error);
    this.#browser.send({ type: "error", message: "I missed that. Say it once more?" });
  }
}
