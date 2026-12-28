import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { Bookings, openFile, type Booking } from "../src/booked.ts";
import { languages } from "../src/language.ts";
import type { Address } from "../src/ring.ts";

const MINUTE = 60_000;
const address: Address = {
  endpoint: "https://fcm.googleapis.com/fcm/send/made-up",
  keys: { p256dh: Buffer.alloc(65, 1).toString("base64url"), auth: Buffer.alloc(16, 1).toString("base64url") },
};

function setUp(send?: () => Promise<unknown>) {
  const clock = { now: 1_000_000_000 };
  const sent: { title: string; body: string }[] = [];
  let kept: Booking[] = [];
  const bookings = new Bookings(
    send ?? (async (_, message) => sent.push(JSON.parse(message) as { title: string; body: string })),
    (all) => (kept = structuredClone(all)),
    [],
    () => clock.now,
  );
  const book = (more: Record<string, unknown> = {}, person = "someone") => bookings.add(person, { task: "write the report", at: clock.now + 5 * MINUTE, address, ...more });
  const pass = (minutes: number) => {
    clock.now += minutes * MINUTE;
    bookings.tick();
  };
  return { bookings, clock, sent, book, pass, kept: () => kept };
}

test("the page can name its own booking and take it back, even before it arrives", () => {
  const { bookings, book, pass, sent } = setUp();
  const [id, late] = ["a".repeat(32), "b".repeat(32)];
  assert.equal(book({ id }), id);
  assert.equal(book({ id }), "wrong", "a name is used once");
  assert.equal(book({ id: "short" }), "wrong");
  assert.equal(book({ id: 7 }), "wrong");
  bookings.remove(id);
  bookings.remove(late);
  assert.equal(book({ id: late }), "wrong");
  pass(5);
  assert.equal(sent.length, 0);
});

test("rings at the chosen time, once", () => {
  const { bookings, book, pass, sent } = setUp();
  const id = book();
  pass(4);
  assert.equal(sent.length, 0);
  pass(1);
  pass(1);
  assert.equal(sent.length, 1);
  assert.match(sent[0]!.body, /write the report/);
  assert.equal(bookings.see(id)?.ringing, true);
});

test("each dodge brings an easier step, and it gives up after three rings", () => {
  const { bookings, book, pass, sent, kept } = setUp();
  const id = book();
  pass(5);
  for (let dodge = 0; dodge < 2; dodge++) {
    assert.equal(bookings.later(id)?.ringing, false);
    pass(9);
    assert.equal(sent.length, dodge + 1);
    pass(1);
  }
  assert.deepEqual(sent.map(({ body }) => body.split("\n")[1]), languages.en.ring.steps);
  assert.equal(bookings.see(id)?.last, true);
  assert.equal(bookings.later(id), undefined);
  pass(60);
  assert.equal(sent.length, 3);
  assert.deepEqual(kept(), []);
});

test("a missed ring counts as a dodge", () => {
  const { bookings, book, pass, sent, kept } = setUp();
  const id = book();
  pass(5);
  pass(2);
  assert.equal(bookings.see(id)?.ringing, false);
  pass(10);
  pass(2);
  pass(10);
  assert.equal(sent.length, 3);
  pass(2);
  assert.deepEqual(kept(), []);
});

test("pressing 10 more minutes twice only counts once", () => {
  const { bookings, book, pass } = setUp();
  const id = book();
  pass(5);
  const first = bookings.later(id)?.at;
  assert.equal(bookings.later(id)?.at, first);
});

test("answering or cancelling deletes everything", () => {
  const { bookings, book, pass, sent, kept } = setUp();
  const id = book();
  assert.equal(kept().length, 1);
  assert.equal(kept()[0]?.person, "", "who asked is not saved");
  bookings.remove(id);
  assert.deepEqual(kept(), []);
  pass(10);
  assert.equal(sent.length, 0);
});

test("turns down bad bookings and too many", () => {
  const { clock, book } = setUp();
  for (const odd of [{ task: " " }, { at: "4" }, { at: NaN }, { at: clock.now - 5 * MINUTE }, { at: clock.now + 50 * 60 * MINUTE }, { address: { endpoint: "https://example.com" } }])
    assert.equal(book(odd), "wrong", JSON.stringify(odd));
  for (let n = 0; n < 3; n++) assert.ok(book().length > 20);
  assert.equal(book(), "full");
  assert.ok(book({}, "someone else").length > 20);
});

test("can call back at the same time tomorrow", () => {
  const { bookings, clock, book, pass, sent } = setUp();
  const id = book({ at: clock.now + 24 * 60 * MINUTE + 30_000 });
  pass(23 * 60);
  assert.equal(sent.length, 0);
  pass(61);
  assert.equal(bookings.see(id)?.ringing, true);
});

test("rings in Kannada, and works without notifications", () => {
  const { bookings, book, pass, sent } = setUp();
  book({ language: "kn" });
  const quiet = book({ address: undefined });
  pass(5);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.title, languages.kn.ring.calling);
  assert.equal(bookings.see(quiet)?.ringing, true);
});

test("forgets an address that no longer works, but keeps the booking", async (t) => {
  t.mock.method(console, "error", () => {});
  const { bookings, book, pass, kept } = setUp(async () => {
    throw Object.assign(new Error("gone"), { statusCode: 410 });
  });
  const id = book();
  pass(5);
  await wait(1);
  assert.equal(kept()[0]?.address, undefined);
  assert.equal(bookings.see(id)?.ringing, true);
});

test("doesn't ring hours late after the app was off", () => {
  const { book, clock, bookings, sent, kept } = setUp();
  book();
  clock.now += 3 * 60 * MINUTE;
  bookings.tick();
  assert.equal(sent.length, 0);
  assert.deepEqual(kept(), []);
});

test("bookings survive a restart", async () => {
  const folder = await mkdtemp(join(tmpdir(), "booked-"));
  try {
    const { saved, save } = await openFile(folder);
    assert.deepEqual(saved, []);
    const { book, kept } = setUp();
    book();
    save([]);
    save(kept());
    await wait(100);
    assert.deepEqual((await openFile(folder)).saved, kept());
  } finally {
    await rm(folder, { recursive: true });
  }
});

test("rings with what was prepared, smaller after a dodge", () => {
  const { bookings, book, pass, sent } = setUp();
  const id = book();
  const prepared = { kind: "hands" as const, first: "Open the file", smaller: "Find the file", lines: ["a", "b", "c"] };
  bookings.ready(id, prepared);
  pass(5);
  bookings.later(id);
  pass(10);
  bookings.later(id);
  pass(10);
  assert.deepEqual(sent.map(({ body }) => body.split("\n")[1]), ["Open the file", "Find the file", languages.en.ring.steps[2]]);
  assert.deepEqual(bookings.see(id)?.prepared, prepared);
  bookings.remove(id);
  bookings.ready(id, prepared);
  assert.equal(bookings.see(id), undefined);
});
