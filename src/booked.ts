// Calls people have asked for. Keeps only what it needs to ring them, and deletes it when the ringing is over.
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { toCode, toLanguage, type Code } from "./language.ts";
import type { Prepared } from "./prepare.ts";
import { toAddress, type Address, type Send } from "./ring.ts";

export interface Booking {
  id: string;
  /** Only for counting. Never saved to the file. */
  person: string;
  task: string;
  language: Code;
  /** When it rings next. */
  at: number;
  /** How many times it has rung. */
  rings: number;
  ringing: boolean;
  /** Missing when the person didn't allow notifications. Their open page rings instead. */
  address?: Address | undefined;
  /** Missing until it is ready, or when that failed. */
  prepared?: Prepared | undefined;
}
/** What the person's own page may see. */
export interface Shown {
  language: Code;
  task: string;
  at: number;
  ringing: boolean;
  step: string;
  last: boolean;
  prepared?: Prepared | undefined;
}

const MINUTE = 60_000;
export const MOST_RINGS = 3;
const LATER = 10 * MINUTE;
const RING_FOR = 2 * MINUTE;
const TOO_LATE = 60 * MINUTE;
/** Any time tomorrow, and a little more in case the clocks differ. */
const FURTHEST = 49 * 60 * MINUTE;
const EACH_PERSON = 3;
const EVERYBODY = 200;
/** The page's own secret name for a booking: 24 random bytes. */
const NAME = /^[\w-]{32}$/;

export class Bookings {
  #all = new Map<string, Booking>();
  /** Taken back lately. On a bad network that can arrive before the booking itself. */
  #gone = new Set<string>();
  #send: Send;
  #save: (all: Booking[]) => void;
  #now: () => number;

  constructor(send: Send, save: (all: Booking[]) => void, saved: Booking[] = [], now: () => number = Date.now) {
    this.#send = send;
    this.#save = save;
    this.#now = now;
    for (const booking of saved) this.#all.set(booking.id, booking);
  }

  /** Returns the secret the person's page uses for this booking, or why there isn't one. */
  add(person: string, asked: Record<string, unknown>): string | "wrong" | "full" {
    const task = typeof asked.task === "string" ? asked.task.trim().slice(0, 200) : "";
    const { at, id = randomBytes(24).toString("base64url") } = asked;
    const now = this.#now();
    if (!task || typeof at !== "number" || !(at > now - MINUTE && at <= now + FURTHEST)) return "wrong";
    if (typeof id !== "string" || !NAME.test(id) || this.#all.has(id) || this.#gone.has(id)) return "wrong";
    const address = asked.address === undefined ? undefined : toAddress(asked.address);
    if (asked.address !== undefined && !address) return "wrong";
    const mine = [...this.#all.values()].filter((booking) => booking.person === person);
    if (mine.length >= EACH_PERSON || this.#all.size >= EVERYBODY) return "full";
    this.#all.set(id, { id, person, task, language: toCode(asked.language), at, rings: 0, ringing: false, address });
    this.#changed();
    return id;
  }

  see(id: unknown): Shown | undefined {
    const booking = this.#find(id);
    if (!booking) return undefined;
    const { task, at, ringing, rings, prepared, language } = booking;
    return { language, task, at, ringing, step: stepFor(booking), last: rings >= MOST_RINGS, prepared };
  }

  /** The task is ready. The booking may be gone by now. */
  ready(id: string, prepared: Prepared): void {
    const booking = this.#find(id);
    if (!booking) return;
    booking.prepared = prepared;
    this.#changed();
  }

  /** "10 more minutes". After the last ring it gives up for the day and forgets the booking. */
  later(id: unknown): Shown | undefined {
    const booking = this.#find(id);
    if (!booking) return undefined;
    if (booking.ringing) {
      this.#putOff(booking);
      this.#changed();
    }
    return this.see(id);
  }

  /** The person answered or cancelled. Either way there is nothing left to keep. */
  remove(id: unknown): void {
    if (typeof id !== "string" || !NAME.test(id)) return;
    this.#gone.add(id);
    for (const old of this.#gone) if (this.#gone.size > 1000) this.#gone.delete(old);
    if (this.#all.delete(id)) this.#changed();
  }

  /** Rings everybody whose time has come. */
  tick(): void {
    const now = this.#now();
    let changed = false;
    for (const booking of this.#all.values()) {
      if (booking.ringing && now >= booking.at + RING_FOR) {
        this.#putOff(booking);
        changed = true;
      } else if (!booking.ringing && now >= booking.at + TOO_LATE) {
        this.#all.delete(booking.id);
        changed = true;
      } else if (!booking.ringing && now >= booking.at) {
        booking.ringing = true;
        booking.rings += 1;
        booking.at = now;
        changed = true;
        this.#ring(booking);
      }
    }
    if (changed) this.#changed();
  }

  #putOff(booking: Booking): void {
    if (booking.rings >= MOST_RINGS) return void this.#all.delete(booking.id);
    booking.ringing = false;
    booking.at = this.#now() + LATER;
  }

  #ring(booking: Booking): void {
    if (!booking.address) return;
    const { ring } = toLanguage(booking.language);
    const message = JSON.stringify({ call: true, title: ring.calling, body: `${booking.task}\n${stepFor(booking)}` });
    this.#send(booking.address, message).catch((error: unknown) => {
      const { statusCode } = error as { statusCode?: number };
      console.error("A ring failed:", statusCode ?? "no answer");
      if (statusCode !== 404 && statusCode !== 410) return;
      booking.address = undefined;
      this.#changed();
    });
  }

  #find(id: unknown): Booking | undefined {
    return typeof id === "string" ? this.#all.get(id) : undefined;
  }

  #changed(): void {
    this.#save([...this.#all.values()].map((booking) => ({ ...booking, person: "" })));
  }
}

/** Each dodge gets something easier. The last ring asks what makes it hard. */
function stepFor({ language, rings, prepared }: Booking): string {
  if (prepared && rings < MOST_RINGS) return rings === 2 ? prepared.smaller : prepared.first;
  const { steps } = toLanguage(language).ring;
  return steps[Math.min(Math.max(rings, 1), steps.length) - 1] ?? "";
}

/** Keeps bookings in one small file, so restarting the app doesn't lose them. */
export async function openFile(folder: string): Promise<{ saved: Booking[]; save: (all: Booking[]) => void }> {
  const file = join(folder, "bookings.json");
  await mkdir(folder, { recursive: true });
  let saved: Booking[] = [];
  try {
    const value: unknown = JSON.parse(await readFile(file, "utf8"));
    if (Array.isArray(value)) saved = value as Booking[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error("Could not read the saved bookings. Starting without them.");
  }
  let writing = Promise.resolve();
  const save = (all: Booking[]): void => {
    const text = JSON.stringify(all);
    writing = writing
      .then(() => writeFile(`${file}.new`, text, { mode: 0o600 }))
      .then(() => rename(`${file}.new`, file))
      .catch((error: unknown) => console.error("Could not save the bookings:", (error as NodeJS.ErrnoException).code));
  };
  return { saved, save };
}
