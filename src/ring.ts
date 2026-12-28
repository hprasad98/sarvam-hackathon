// Rings a person's phone through their browser's notification service.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import { join } from "node:path";
import { generateVAPIDKeys, sendNotification } from "web-push";

export interface Address {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}
export interface Keys {
  publicKey: string;
  privateKey: string;
}
export type Send = (address: Address, message: string) => Promise<unknown>;

/** The page chooses where a ring is sent, so only real notification services are allowed. */
const SERVICES = ["fcm.googleapis.com", "push.services.mozilla.com", "notify.windows.com", "push.apple.com"];

export function toAddress(value: unknown): Address | undefined {
  if (!value || typeof value !== "object") return undefined;
  const { endpoint, keys } = value as { endpoint?: unknown; keys?: unknown };
  if (typeof endpoint !== "string" || endpoint.length > 1000 || !URL.canParse(endpoint)) return undefined;
  const url = new URL(endpoint);
  const known = SERVICES.some((service) => url.hostname === service || url.hostname.endsWith(`.${service}`));
  if (url.protocol !== "https:" || url.port || url.username || url.password || !known) return undefined;
  if (!keys || typeof keys !== "object") return undefined;
  const { p256dh, auth } = keys as { p256dh?: unknown; auth?: unknown };
  const isKey = (key: unknown, length: number): key is string => typeof key === "string" && /^[\w-]+=*$/.test(key) && Buffer.from(key, "base64url").length === length;
  return isKey(p256dh, 65) && isKey(auth, 16) ? { endpoint, keys: { p256dh, auth } } : undefined;
}

/** Made once and kept. A phone that agreed to rings only accepts them signed with the same keys. */
export async function loadKeys(folder: string): Promise<Keys> {
  const file = join(folder, "ring-keys.json");
  try {
    return JSON.parse(await readFile(file, "utf8")) as Keys;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const keys = generateVAPIDKeys();
  await mkdir(folder, { recursive: true });
  await writeFile(file, JSON.stringify(keys), { mode: 0o600, flag: "wx" });
  return keys;
}

const KEEP_TRYING_SECONDS = 10 * 60;

export function sender(keys: Keys, site: string): Send {
  const vapidDetails = { subject: site, ...keys };
  return (address, message) => sendNotification(address, message, { vapidDetails, TTL: KEEP_TRYING_SECONDS, urgency: "high", timeout: 10_000 });
}

const TEST_RINGS = 5;
const MINUTE = 60_000;
const TESTS_AT_ONCE = 10;

/** Five rings, a minute apart, to see how late they reach a locked phone. */
export class RingTest {
  #send: Send;
  #running = new Map<string, NodeJS.Timeout>();

  constructor(send: Send) {
    this.#send = send;
  }

  /** Starting again replaces that person's earlier test. */
  start(person: string, address: Address): boolean {
    if (!this.#running.has(person) && this.#running.size >= TESTS_AT_ONCE) return false;
    clearInterval(this.#running.get(person));
    let ring = 0;
    const timer = setInterval(() => {
      if (ring === TEST_RINGS) return; // Node 22's test clock runs a stopped timer again
      ring += 1;
      if (ring === TEST_RINGS) this.#stop(person, timer);
      this.#send(address, JSON.stringify({ ring, of: TEST_RINGS, sentAt: Date.now() })).catch((error: unknown) => {
        console.error("A test ring failed:", (error as { statusCode?: number }).statusCode ?? "no answer");
        this.#stop(person, timer);
      });
    }, MINUTE);
    this.#running.set(person, timer);
    return true;
  }

  #stop(person: string, timer: NodeJS.Timeout): void {
    clearInterval(timer);
    if (this.#running.get(person) === timer) this.#running.delete(person);
  }
}

export async function readJson(request: IncomingMessage, most = 4096): Promise<unknown> {
  let text = "";
  for await (const part of request) {
    text += String(part);
    if (text.length > most) return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
