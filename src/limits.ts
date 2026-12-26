// Keeps a public link from spending more than the owner allows. Counts live in memory and hold no names.
import type { IncomingMessage } from "node:http";
import { BlockList, isIP, isIPv6 } from "node:net";
import type { Meter } from "./cost.ts";

export interface Rules {
  /** Longest call, in minutes. */
  callMinutes: number;
  callsPerPerson: number;
  /** For everybody together, in one day. */
  rupeesPerDay: number;
  callsAtOnce: number;
}
export type Refusal = "busy" | "person" | "day";

/** A limit that isn't a number would never be reached, so stop instead of running without it. */
export function readRules(env: Record<string, string | undefined>): Rules {
  const read = (name: string, usual: number): number => {
    const value = env[name]?.trim() ? Number(env[name]) : usual;
    if (!Number.isFinite(value) || value < 0) throw new Error(`${name} must be a number, 0 or more.`);
    return value;
  };
  return {
    callMinutes: read("CALL_MINUTES", 10),
    callsPerPerson: read("CALLS_PER_PERSON", 3),
    rupeesPerDay: read("RUPEES_PER_DAY", 20),
    callsAtOnce: read("CALLS_AT_ONCE", 3),
  };
}

/** How many tasks are prepared for one person in a day. */
const PREPARED_PER_PERSON = 10;
/** How many voice notes are sorted for one person in a day. */
const PLANNED_PER_PERSON = 10;
/** How many photos are read for one person in a day. */
const PHOTOS_PER_PERSON = 5;
/** How many messages are written or translated for one person in a day. */
const MESSAGES_PER_PERSON = 20;
const INDIA = 5.5 * 60 * 60_000;

export class Limits {
  readonly rules: Rules;
  #now: () => number;
  #day = "";
  #calls = new Map<string, number>();
  #prepared = new Map<string, number>();
  #planned = new Map<string, number>();
  #photos = new Map<string, number>();
  #messages = new Map<string, number>();
  #meters = new Set<Meter>();
  #active = new Set<Meter>();

  constructor(rules: Rules, now: () => number = Date.now) {
    this.rules = rules;
    this.#now = now;
  }

  /** Counts a new call, or says why there can't be one. */
  start(person: string, meter: Meter): Refusal | undefined {
    this.#newDay();
    const calls = this.#calls.get(person) ?? 0;
    if (this.spentUp) return "day";
    if (calls >= this.rules.callsPerPerson) return "person";
    if (this.#active.size >= this.rules.callsAtOnce) return "busy";
    this.#calls.set(person, calls + 1);
    this.#meters.add(meter);
    this.#active.add(meter);
    return undefined;
  }

  /** Counts one task being prepared, or says no. */
  prepare(person: string, meter: Meter): boolean {
    return this.#count(this.#prepared, PREPARED_PER_PERSON, person, meter);
  }

  /** Counts one voice note being sorted, or says no. */
  plan(person: string, meter: Meter): boolean {
    return this.#count(this.#planned, PLANNED_PER_PERSON, person, meter);
  }

  /** Counts one photo being read, or says no. */
  photo(person: string, meter: Meter): boolean {
    return this.#count(this.#photos, PHOTOS_PER_PERSON, person, meter);
  }

  /** Counts one message being written or translated, or says no. */
  message(person: string, meter: Meter): boolean {
    return this.#count(this.#messages, MESSAGES_PER_PERSON, person, meter);
  }

  #count(counts: Map<string, number>, most: number, person: string, meter: Meter): boolean {
    this.#newDay();
    const done = counts.get(person) ?? 0;
    if (this.spentUp || done >= most) return false;
    counts.set(person, done + 1);
    this.#meters.add(meter);
    return true;
  }

  stop(meter: Meter): void {
    this.#active.delete(meter);
  }

  get spentUp(): boolean {
    this.#newDay();
    let spent = 0;
    for (const meter of this.#meters) spent += meter.total;
    return spent >= this.rules.rupeesPerDay;
  }

  /** Days change at midnight in India. A call still going then counts towards the new day. */
  #newDay(): void {
    const today = new Date(this.#now() + INDIA).toISOString().slice(0, 10);
    if (today === this.#day) return;
    this.#day = today;
    this.#calls.clear();
    this.#prepared.clear();
    this.#planned.clear();
    this.#photos.clear();
    this.#messages.clear();
    this.#meters = new Set(this.#active);
  }
}

const inside = new BlockList();
for (const [net, bits] of [["10.0.0.0", 8], ["172.16.0.0", 12], ["192.168.0.0", 16], ["100.64.0.0", 10], ["127.0.0.0", 8]] as const) inside.addSubnet(net, bits, "ipv4");
inside.addAddress("::1", "ipv6");
inside.addSubnet("fc00::", 7, "ipv6");
inside.addSubnet("fe80::", 10, "ipv6");

const plain = (address: string): string => address.trim().replace(/^::ffff:(?=\d+\.)/i, "");
const isInside = (address: string): boolean => inside.check(address, isIPv6(address) ? "ipv6" : "ipv4");

/** One home usually shares the first half of an IPv6 address. */
function group(address: string): string {
  if (!isIPv6(address)) return address;
  const [head = "", tail] = address.toLowerCase().split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const full = tail === undefined ? start : [...start, ...Array<string>(8 - start.length - end.length).fill("0"), ...end];
  return full.slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "")).join(":");
}

/**
 * Who is calling, or undefined for the owner on their own computer, who has no daily limits.
 * Railway writes the visitor's address in X-Real-IP itself. Elsewhere a visitor could make that header up.
 */
export function caller(request: Pick<IncomingMessage, "headers" | "socket">, onRailway = false): string | undefined {
  const direct = plain(request.socket.remoteAddress ?? "");
  const { headers } = request;
  const forwarded = headers["x-forwarded-for"];
  const passedOn = forwarded !== undefined || ["forwarded", "x-real-ip", "x-forwarded-host", "x-forwarded-proto", "via"].some((name) => headers[name] !== undefined);
  const host = (headers.host ?? "").replace(/:\d+$/, "");
  const loopback = direct === "::1" || direct.startsWith("127.");
  if (loopback && !passedOn && ["localhost", "127.0.0.1", "[::1]"].includes(host)) return undefined;
  // Only a nearby proxy may say who is calling, and only the last address is the one it saw itself.
  const last = plain(String((onRailway ? headers["x-real-ip"] : forwarded) ?? "").split(",").at(-1) ?? "");
  return group(isIP(last) && isInside(direct) ? last : direct);
}
