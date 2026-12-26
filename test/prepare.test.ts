import assert from "node:assert/strict";
import { test } from "node:test";
import { languages } from "../src/language.ts";
import { patient, prepare, toLines, toPrepared, toSteps, type Helpers } from "../src/prepare.ts";

const how = languages.en.prepare;
/** A made-up Sarvam that writes these in order and rates them all the same. */
function fake({ steps = ["Open the file.\nFind the file."], drafts = ["Title: ___\nAim: ___\nEnd: ___"], rate = 0.9 }: { steps?: string[]; drafts?: string[]; rate?: number }) {
  const asked = { steps: 0, drafts: 0 };
  const helpers: Helpers = {
    kindOf: async () => "outline",
    write: async (instructions) => (instructions === how.steps ? steps[Math.min(asked.steps++, steps.length - 1)] : drafts[Math.min(asked.drafts++, drafts.length - 1)]) ?? "",
    rateSteps: async () => 0.9,
    rateLines: async () => rate,
  };
  return { helpers, asked };
}

test("prepares a first step, a smaller one and a draft", async () => {
  const { helpers, asked } = fake({});
  assert.deepEqual(await prepare("write the report", how, helpers), { kind: "outline", first: "Open the file.", smaller: "Find the file.", lines: ["Title: ___", "Aim: ___", "End: ___"] });
  assert.deepEqual(asked, { steps: 1, drafts: 1 });
});

test("brings only the step when it doesn't trust any draft", async () => {
  const { helpers, asked } = fake({ rate: 0.2 });
  assert.deepEqual((await prepare("write the report", how, helpers))?.lines, []);
  assert.equal(asked.drafts, 3);
});

test("tries again after an unusable answer, and gives up without a step", async () => {
  assert.equal((await prepare("x", how, fake({ steps: ["Hm", "Open it.\nLook at it."] }).helpers))?.first, "Open it.");
  assert.equal(await prepare("x", how, fake({ steps: ["Hm"] }).helpers), undefined);
});

test("reads steps on one line, in Kannada too, and turns brackets into blanks", () => {
  assert.deepEqual(toSteps("ಇಮೇಲ್ ಓಪನ್ ಮಾಡು. ಸಬ್ಜೆಕ್ಟ್ ಹಾಕು."), ["ಇಮೇಲ್ ಓಪನ್ ಮಾಡು.", "ಸಬ್ಜೆಕ್ಟ್ ಹಾಕು."]);
  assert.deepEqual(toLines("- **Dear** [name],\n\n2. Thank you for _____"), ["Dear ___,", "Thank you for ___"]);
});

test("refuses preparation from the browser that isn't shaped right, and cuts it short", () => {
  assert.equal(toPrepared({ kind: "other", first: "a", smaller: "b", lines: [] }), undefined);
  assert.equal(toPrepared({ kind: "hands", first: 4, smaller: "b" }), undefined);
  const big = toPrepared({ kind: "hands", first: "a".repeat(900), smaller: "b", lines: Array(50).fill("c".repeat(900)) });
  assert.deepEqual([big?.first.length, big?.lines.length, big?.lines[0]?.length], [140, 8, 240]);
});

test("waits when Sarvam is busy, but not after other errors", async () => {
  let tries = 0;
  assert.equal(await patient(async () => (++tries < 3 ? Promise.reject(new Error("Sarvam /x returned 429: busy")) : "done"), 1), "done");
  tries = 0;
  await assert.rejects(patient(async () => (tries++, Promise.reject(new Error("Sarvam /x returned 400: wrong"))), 1));
  assert.equal(tries, 1);
});

test("takes the numbers off lists in Indian scripts too", () => {
  assert.deepEqual(toLines("१. पेपर उठाओ\n२) फ़ाइल खोलो"), ["पेपर उठाओ", "फ़ाइल खोलो"]);
});
