import assert from "node:assert/strict";
import { test } from "node:test";
import { Call, type ToBrowser } from "../src/call.ts";
import type { Feedback } from "../src/habits.ts";
import { languages } from "../src/language.ts";
import { sawTrouble, type Seen } from "../src/watch.ts";

const { oneStep, comeBack, checkIn } = languages.en;
const MINUTE = 100; // a real minute, shortened
const wait = (minutes: number) => new Promise((resolve) => setTimeout(resolve, minutes * MINUTE));

function setup(sees: (muttered: string[]) => Seen, feedback?: Feedback) {
  const sent: ToBrowser[] = [];
  const asked: string[] = [];
  const call = new Call(
    "clean my desk",
    {
      decide: async () => ({ choice: "quiet", probabilities: { quiet: 1, speak: 0, finish: 0 } }),
      stopsEarly: async () => false,
      repeats: async () => false,
      confirmsDone: async () => true,
      chat: async (_, lines) => (asked.push(lines.at(-1)?.content ?? ""), "Start with the cups."),
      speak: async () => Buffer.from("sound"),
      writeNote: async () => undefined,
      when: async () => undefined,
      book: async () => undefined,
      whatAbout: async (heard) => ({ about: heard === "too much" && feedback ? feedback : "other", switched: false }),
      nameTask: async () => "",
      watch: async (_, muttered) => sees(muttered),
      tookOffer: async (_, heard) => heard === "yes please",
    },
    { send: (m) => sent.push(m), audio: () => {} },
    { minuteMs: MINUTE, wins: ["the kitchen"], now: () => (performance.now() / MINUTE) * 60_000 },
  );
  return { call, asked, sent, said: () => sent.flatMap((m) => (m.type === "say" ? [m.text] : [])) };
}

test("offers one small step after a few unhappy mutters, but only in a pause", async () => {
  const { call, said, sent } = setup(() => "struggling");
  await call.heard("ugh");
  await wait(0.3);
  assert.deepEqual(said(), [], "one mutter is not enough");
  await call.heard("not there either");
  call.partial("why is");
  await wait(0.3);
  assert.deepEqual(said(), [], "still talking");
  await call.heard("why is there so much");
  await wait(0.3);
  assert.deepEqual(said(), [oneStep]);
  assert.equal(sent.some((m) => m.type === "noticed"), true);
  await call.end();
});

test("a yes to the offer gets a step and a true reminder, and a mutter doesn't", async () => {
  const { call, said, asked } = setup((muttered) => (muttered.length > 1 ? "struggling" : "fine"));
  await call.heard("ugh");
  await call.heard("not again");
  await wait(0.3);
  call.played();
  await call.heard("where's the tape");
  assert.deepEqual(said(), [oneStep]);
  await call.heard("yes please");
  assert.deepEqual(said(), [oneStep, "Start with the cups."]);
  assert.match(asked[0] ?? "", /the kitchen/);
  await call.end();
});

test("does not offer again soon after", async () => {
  const { call, said } = setup(() => "struggling");
  for (const text of ["ugh", "no", "not again", "why"]) {
    await call.heard(text);
    await wait(0.3);
  }
  assert.deepEqual(said(), [oneStep]);
  await call.end();
});

test("checks in early on someone who drifted, even if they keep laughing at the video", async () => {
  const { call, said } = setup(() => "drifting");
  await call.heard("let me see this message");
  await wait(2.2);
  await call.heard("haha");
  assert.deepEqual(said(), []);
  await wait(1.6);
  assert.deepEqual(said(), [comeBack]);
  await call.end();
});

test("someone who comes back to the task is left alone", async () => {
  const { call, said } = setup((muttered) => (muttered.at(-1) === "okay, papers" ? "fine" : "drifting"));
  await call.heard("let me see this message");
  await call.heard("okay, papers");
  await wait(4.5);
  assert.deepEqual(said(), []);
  await call.end();
});

test("stops watching once told it's too much", async () => {
  const { call, said } = setup(() => "struggling", "less");
  await call.heard("too much");
  await call.heard("ugh");
  await call.heard("not again");
  await wait(0.3);
  assert.equal(said().includes(oneStep), false);
  assert.equal(said().includes(checkIn), false);
  await call.end();
});

test("anything he isn't sure of counts as fine", () => {
  assert.equal(sawTrouble({ choice: "struggling", probabilities: { struggling: 0.69 } }), "fine");
  assert.equal(sawTrouble({ choice: "struggling", probabilities: { struggling: 0.7 } }), "struggling");
  assert.equal(sawTrouble({ choice: "talking", probabilities: { talking: 0.99 } }), "fine");
});
