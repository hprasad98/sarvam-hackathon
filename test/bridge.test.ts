import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

const kept = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value), removeItem: (key: string) => kept.delete(key) } });
// @ts-expect-error The page's code is plain JavaScript.
const { clearBridge, laid, lay, praise } = (await import("../public/bridge.js")) as { clearBridge(): void; laid(): string; lay(kind: string): string; praise(all: string): string };

beforeEach(() => clearBridge());

test("adds a stone for each finished task and keeps it", () => {
  assert.match(praise(lay("s")), /first stone/);
  assert.match(praise(lay("s")), /stone 2/);
  assert.equal(laid(), "ss");
});

test("part of a task is a pebble and never counts as a stone", () => {
  lay("s");
  assert.match(praise(lay("p")), /pebble/);
  assert.match(praise(lay("s")), /stone 2/);
});

test("the seventh stone completes a bridge", () => {
  for (let n = 0; n < 6; n++) lay("s");
  assert.match(praise(lay("s")), /whole bridge/);
  assert.match(praise(lay("s")), /stone 8/);
});

test("ignores anything odd in storage", () => {
  kept.set("stay-on-the-line.bridge", "s<b>s");
  assert.equal(laid(), "ss");
});
