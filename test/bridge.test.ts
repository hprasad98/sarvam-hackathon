import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

const kept = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value), removeItem: (key: string) => kept.delete(key) } });
// @ts-expect-error The page's code is plain JavaScript.
const { clearBridge, laid, lay, names, place, praise, stepFor, unname } = (await import("../public/bridge.js")) as {
  clearBridge(): void;
  laid(): string;
  lay(kind: string, task?: string): string;
  names(all?: string): string[];
  place(all: string): string | undefined;
  praise(all: string): string;
  stepFor(note: { done: string; next: string; steps?: string[] }): string;
  unname(task: string): void;
};
const NAMES = "stay-on-the-line.bridge.names";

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

test("the seventh stone reaches a place, and the next bridge a different one", () => {
  for (let n = 0; n < 6; n++) lay("s");
  assert.match(praise(lay("s")), /temple by the river/);
  assert.match(praise(lay("s")), /stone 8/);
  for (let n = 0; n < 5; n++) lay("s");
  assert.match(praise(lay("s")), /mango grove/);
  for (let n = 0; n < 6; n++) lay("s");
  assert.match(praise(lay("s")), /mountain at sunrise/);
  for (let n = 0; n < 6; n++) lay("s");
  assert.equal(place(lay("s")), "temple");
});

test("says nothing of the place before it is reached, or for a pebble after it", () => {
  for (let n = 1; n <= 6; n++) {
    const all = lay("s");
    assert.equal(place(all), undefined);
    assert.doesNotMatch(praise(all), /temple|grove|mountain/);
  }
  lay("s");
  assert.equal(place(lay("p")), undefined);
});

test("keeps the names of the last seven stones only", () => {
  for (let n = 1; n <= 9; n++) lay("s", `Task ${n}`);
  lay("p", "Half a task");
  assert.deepEqual(names(), ["Task 3", "Task 4", "Task 5", "Task 6", "Task 7", "Task 8", "Task 9"]);
});

test("stones laid before names were kept stay blank", () => {
  kept.set("stay-on-the-line.bridge", "sss");
  assert.deepEqual(names(), ["", "", ""]);
  lay("s", "Water the plants");
  assert.deepEqual(names(), ["", "", "", "Water the plants"]);
});

test("survives bad names in storage", () => {
  lay("s", "Sort the post");
  for (const bad of ["{broken", "null", "7", '{"a":1}']) {
    kept.set(NAMES, bad);
    assert.deepEqual(names(), [""]);
  }
  kept.set(NAMES, '[1,null,{"a":1}]');
  assert.deepEqual(names(), [""]);
});

test("deleting a task clears its name but not its stone", () => {
  lay("s", "Clean my desk");
  lay("s", "Water the plants");
  unname("clean the desk");
  assert.deepEqual(names(), ["", "Water the plants"]);
  assert.equal(laid(), "ss");
});

test("forgetting the bridge clears the names too", () => {
  lay("s", "Sort the post");
  clearBridge();
  assert.equal(kept.has(NAMES), false);
  assert.equal(laid(), "");
});

test("shows the first small step of a waiting task, else where it stopped", () => {
  assert.equal(stepFor({ done: "", next: "", steps: ["Find the bill", "Pay it"] }), "Find the bill");
  assert.equal(stepFor({ done: "the drawer", next: "the cables", steps: ["Find the bill"] }), "the cables");
  assert.equal(stepFor({ done: "", next: "" }), "");
});

test("ignores anything odd in storage", () => {
  kept.set("stay-on-the-line.bridge", "s<b>s");
  assert.equal(laid(), "ss");
});
