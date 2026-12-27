import assert from "node:assert/strict";
import { test } from "node:test";
import { Call, type Services, type ToBrowser } from "../src/call.ts";
import { languages } from "../src/language.ts";
import { CHECK_IN_MINUTES, shift, toHabits, type About, type Habits } from "../src/habits.ts";

interface Saved { checkIn: number; helps: string; stuck: number[] }
interface Report { stuckAt?: number; checkIns?: number; useful?: number; feedback?: string }
interface Page {
  CHECK_IN_MINUTES: number[];
  learn(before: Saved, report: Report): { next: Saved; changes: string[] };
  pattern(habits: Saved): number | undefined;
}
const path = "../public/habits.js";
const page = (await import(path)) as Page;
const start: Saved = { checkIn: 8, helps: "", stuck: [] };
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function setup(about: About, habits: Habits = { checkIn: 8 }, minuteMs = 60_000) {
  const sent: ToBrowser[] = [];
  let time = 0;
  const services: Services = {
    decide: async () => ({ choice: "speak", probabilities: { quiet: 0, speak: 1, finish: 0 } }),
    stopsEarly: async () => false,
    repeats: async () => false,
    confirmsDone: async () => false,
    chat: async () => "Start with the cups.",
    speak: async () => Buffer.from("sound"),
    writeNote: async () => undefined,
    when: async () => undefined,
    book: async () => undefined,
    whatAbout: async () => ({ about, switched: false }),
      nameTask: async () => "",
      watch: async () => "fine",
      tookOffer: async () => false,
  };
  const call = new Call("clean my desk", services, { send: (m) => sent.push(m), audio: () => {} }, { habits, minuteMs, now: () => time });
  const report = () => sent.find((m) => m.type === "report");
  const said = () => sent.flatMap((m) => (m.type === "say" ? [m.text] : []));
  return { call, report, said, pass: (minutes: number) => (time += minutes * 60_000) };
}

test("the page and the server agree on the check-in gaps", () => assert.deepEqual(page.CHECK_IN_MINUTES, CHECK_IN_MINUTES));

test("moves one step at a time and never past the ends", () => {
  assert.equal(shift(8, "less"), 12);
  assert.equal(shift(8, "more"), 5);
  assert.equal(shift(20, "less"), 20);
  assert.equal(shift(3, "more"), 3);
  assert.deepEqual(page.learn({ ...start, checkIn: 20 }, { feedback: "less" }).changes, []);
});

test("ignores habits that make no sense", () => {
  assert.deepEqual(toHabits({ checkIn: 0.01, stuckAt: -5, helps: "shouting" }), { checkIn: 8, stuckAt: undefined, helps: undefined });
  assert.deepEqual(toHabits("hello"), toHabits(undefined));
});

test("learns from being told, and says why", () => {
  const { next, changes } = page.learn(start, { feedback: "less" });
  assert.equal(next.checkIn, 12);
  assert.match(changes[0] ?? "", /too much/);
});

test("checks in less after two check-ins nobody needed, but not after one", () => {
  assert.equal(page.learn(start, { checkIns: 2, useful: 0 }).next.checkIn, 12);
  assert.equal(page.learn(start, { checkIns: 1, useful: 0 }).next.checkIn, 8);
  assert.equal(page.learn(start, { checkIns: 3, useful: 1 }).next.checkIn, 8);
  assert.equal(page.learn(start, { checkIns: 2, useful: 0, feedback: "more" }).next.checkIn, 5);
});

test("sees a pattern only after three similar calls", () => {
  assert.equal(page.pattern({ ...start, stuck: [10, 11] }), undefined);
  assert.equal(page.pattern({ ...start, stuck: [3, 20, 40] }), undefined);
  const { next, changes } = page.learn({ ...start, stuck: [10, 12] }, { stuckAt: 11 });
  assert.equal(page.pattern(next), 11);
  assert.match(changes[0] ?? "", /11 minutes/);
  assert.deepEqual(page.learn(next, { stuckAt: 11 }).changes, []);
});

test("reports when someone first got stuck, but not at the very start", async () => {
  const early = setup("stuck");
  await early.call.heard("I'm stuck");
  await early.call.end();
  assert.equal(early.report()?.stuckAt, undefined);
  const later = setup("stuck");
  later.pass(10);
  await later.call.heard("I'm stuck");
  later.pass(5);
  await later.call.heard("stuck again");
  await later.call.end();
  assert.equal(later.report()?.stuckAt, 10);
});

test("reports what the person asked for", async () => {
  const { call, report, said } = setup("less");
  await call.heard("you check on me too much");
  await call.heard("still too much");
  assert.deepEqual(said(), Array(2).fill("Okay. I'll check in after 12 quiet minutes, not 8."));
  await call.end();
  assert.equal(report()?.feedback, "less");
});

test("says the same number the end screen will show", () => {
  for (const checkIn of CHECK_IN_MINUTES)
    for (const feedback of ["less", "more"] as const) {
      const { checkIn: after } = page.learn({ ...start, checkIn }, { feedback }).next;
      assert.equal(shift(checkIn, feedback), after);
      assert.match(languages.en.promise(checkIn, after, feedback), new RegExp(`\\b${after} quiet minutes`));
      assert.match(languages.kn.promise(checkIn, after, feedback), new RegExp(`\\b${after} ನಿಮಿಷ`));
    }
  assert.match(languages.en.promise(20, 20, "less"), /longest/);
});

test("checks in just before the usual hard moment", async () => {
  const { call, said, report, pass } = setup("other", { checkIn: 20, stuckAt: 10 }, 4);
  await call.begin();
  call.played();
  pass(9);
  await wait(60);
  assert.match(said().at(-1) ?? "", /often where it gets hard/);
  await call.heard("yeah I'm lost");
  await call.end();
  assert.equal(report()?.checkIns, 1);
  assert.equal(report()?.useful, 1);
});

test("changes how it helps", () => {
  assert.match(languages.en.brief({ task: "x", minutes: 1, helps: "talk" }), /talking it through/);
  assert.doesNotMatch(languages.en.brief({ task: "x", minutes: 1 }), /helps them most/);
});
