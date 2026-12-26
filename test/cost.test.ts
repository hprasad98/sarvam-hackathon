import assert from "node:assert/strict";
import { test } from "node:test";
import { Meter } from "../src/cost.ts";
import { fixedLines, languages } from "../src/language.ts";

test("adds up a call in rupees", () => {
  const meter = new Meter();
  meter.heard(16_000 * 2 * 60);
  assert.equal(meter.total.toFixed(4), "0.4900");
  meter.spoke("x".repeat(100));
  meter.wrote(1_000_000, 1_000_000, 0);
  meter.decided(1_000_000);
  assert.equal(meter.total.toFixed(4), "4.9400");
});

test("reuses only lines that say nothing about the person", () => {
  for (const language of Object.values(languages)) {
    const lines = fixedLines(language);
    for (const line of [language.areWeDone, language.goodbye, language.promise(8, 12, "less"), language.promise(20, 20, "less")]) assert.ok(lines.has(line));
    assert.equal(lines.has("Start with the cups."), false);
  }
});

test("counts a voice note by its length", () => {
  const meter = new Meter();
  meter.dictated(30);
  assert.equal(meter.total.toFixed(4), "0.2500");
});
