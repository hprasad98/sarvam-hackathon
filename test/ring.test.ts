import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { loadKeys, RingTest, toAddress, type Address } from "../src/ring.ts";

const keys = { p256dh: Buffer.alloc(65, 1).toString("base64url"), auth: Buffer.alloc(16, 1).toString("base64url") };
const address: Address = { endpoint: "https://fcm.googleapis.com/fcm/send/made-up", keys };

test("rings only go to real notification services", () => {
  assert.deepEqual(toAddress(address), address);
  assert.ok(toAddress({ endpoint: "https://web.push.apple.com/made-up", keys }));
  for (const endpoint of [
    "https://example.com/x",
    "http://fcm.googleapis.com/x",
    "https://fcm.googleapis.com.example.com/x",
    "https://evilfcm.googleapis.com.test/x",
    "https://fcm.googleapis.com:8443/x",
    "https://me@fcm.googleapis.com/x",
    "https://127.0.0.1/x",
    "not an address",
  ])
    assert.equal(toAddress({ endpoint, keys }), undefined, endpoint);
  assert.equal(toAddress({ ...address, keys: { p256dh: "short", auth: "short" } }), undefined);
  assert.equal(toAddress(null), undefined);
});

test("the ring keys are made once and kept", async () => {
  const folder = await mkdtemp(join(tmpdir(), "ring-"));
  try {
    const first = await loadKeys(folder);
    assert.ok(first.publicKey && first.privateKey);
    assert.deepEqual(await loadKeys(folder), first);
  } finally {
    await rm(folder, { recursive: true });
  }
});

test("a test sends five rings, a minute apart", (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"] });
  const sent: number[] = [];
  const rings = new RingTest(async (_, message) => sent.push((JSON.parse(message) as { ring: number }).ring));
  assert.equal(rings.start("someone", address), true);
  assert.deepEqual(sent, []);
  t.mock.timers.tick(60_000);
  assert.deepEqual(sent, [1]);
  for (let minute = 0; minute < 9; minute++) t.mock.timers.tick(60_000);
  assert.deepEqual(sent, [1, 2, 3, 4, 5]);
});

test("starting again replaces the earlier test, and only ten run at once", (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"] });
  let sent = 0;
  const rings = new RingTest(async () => sent++);
  rings.start("0", address);
  rings.start("0", address);
  t.mock.timers.tick(60_000);
  assert.equal(sent, 1);
  for (let person = 1; person < 10; person++) assert.equal(rings.start(String(person), address), true);
  assert.equal(rings.start("one too many", address), false);
});

test("it stops ringing a phone that can't be reached", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"] });
  t.mock.method(console, "error", () => {});
  let tries = 0;
  const rings = new RingTest(async () => {
    tries++;
    throw Object.assign(new Error("gone"), { statusCode: 410 });
  });
  rings.start("someone", address);
  t.mock.timers.tick(60_000);
  await new Promise((done) => setImmediate(done));
  t.mock.timers.tick(60_000);
  assert.equal(tries, 1);
});
