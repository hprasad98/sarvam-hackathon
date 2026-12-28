import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

interface Saved { id: string; task: string; done: string; next: string; finished: boolean; steps?: string[]; due?: string; his?: boolean }
interface Notes {
  notes(): Saved[];
  remember(note: Omit<Saved, "id">): void;
  forTask(task: string): Saved | undefined;
  update(id: string, change: Partial<Saved>): void;
  forget(id: string): void;
  addWaiting(tasks: { task: string; steps: string[]; due?: string; his?: boolean }[]): void;
  wins(task: string, picked?: Saved): string[];
}

const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
});
const path = "../public/notes.js";
const memory = (await import(path)) as Notes;
const note = { task: "Clean my desk", done: "the drawer", next: "the cables", finished: false };
beforeEach(() => store.clear());

test("finds the note for the same task said slightly differently", () => {
  memory.remember(note);
  assert.equal(memory.forTask("clean the desk")?.next, "the cables");
  assert.equal(memory.forTask("clean my car"), undefined);
});

test("keeps one note per task, and starts fresh once finished", () => {
  memory.remember(note);
  memory.remember({ ...note, next: "the shelf" });
  assert.equal(memory.notes().length, 1);
  assert.equal(memory.forTask("clean my desk")?.next, "the shelf");
  memory.remember({ ...note, finished: true });
  assert.equal(memory.forTask("clean my desk"), undefined);
});

test("notes can be edited and deleted", () => {
  memory.remember(note);
  const id = memory.notes()[0]?.id ?? "";
  memory.update(id, { next: "the lamp" });
  assert.equal(memory.notes()[0]?.next, "the lamp");
  memory.forget(id);
  assert.deepEqual(memory.notes(), []);
});

test("survives damaged storage", () => {
  store.set("stay-on-the-line.notes", "{broken");
  assert.deepEqual(memory.notes(), []);
});

test("reminds of what was really finished: this task first, then the newest, never the note being picked up", () => {
  memory.remember({ task: "clean my desk", done: "", next: "", finished: true });
  memory.remember({ task: "pay the bill", done: "", next: "the receipt", finished: false });
  memory.remember({ task: "write the report", done: "the summary", next: "the tables", finished: false });
  memory.remember({ task: "fold the laundry", done: "", next: "", finished: true });
  assert.deepEqual(memory.wins("Clean the desk"), ["clean my desk", "fold the laundry"]);
  assert.deepEqual(memory.wins("write the report", { id: "x", task: "", done: "", next: "", finished: false }), ["the summary", "fold the laundry"]);
  const picked = memory.forTask("write the report");
  assert.deepEqual(memory.wins("write the report", picked), ["fold the laundry", "clean my desk"]);
});

test("keeps tasks from a voice note waiting, first on top, without losing where one stopped", () => {
  memory.remember({ task: "clean my desk", done: "the drawer", next: "the cables", finished: false });
  memory.addWaiting([
    { task: "water the plants", steps: ["Fill the jug"] },
    { task: "Clean the desk", steps: ["Clear one corner"] },
    { task: "water plants", steps: [] },
  ]);
  const saved = memory.notes();
  assert.deepEqual(saved.map((note) => note.task), ["water the plants", "Clean the desk"]);
  assert.equal(new Set(saved.map((note) => note.id)).size, 2);
  assert.equal(memory.forTask("clean my desk")?.next, "the cables");
  assert.deepEqual(saved[0]?.steps, ["Fill the jug"]);
});

test("tells tasks apart by their vowel signs", () => {
  memory.remember({ ...note, task: "कल का काम" });
  assert.equal(memory.forTask("काल की काम"), undefined);
});

test("a message he can write stays marked, so it can be written later", () => {
  memory.addWaiting([{ task: "tell the plumber", steps: ["say the tap leaks"], his: true }, { task: "wash the car", steps: [], his: false }]);
  assert.equal(memory.forTask("tell the plumber")?.his, true);
  assert.equal(memory.forTask("wash the car")?.his, undefined);
});

test("an unfinished task keeps its due date and its message after a call", () => {
  memory.addWaiting([{ task: "post the claim", steps: ["find the receipt"], due: "Due: 29 December", his: true }]);
  memory.remember({ task: "Post the claim", done: "found the receipt", next: "the envelope", finished: false });
  const saved = memory.forTask("post the claim");
  assert.deepEqual([saved?.due, saved?.his, saved?.steps, saved?.next], ["Due: 29 December", true, ["find the receipt"], "the envelope"]);
  memory.addWaiting([{ task: "post the claim", steps: [] }]);
  assert.equal(memory.forTask("post the claim")?.due, undefined, "the newest list they approved had no date");
});

test("a finished task passes nothing on to the next time", () => {
  memory.addWaiting([{ task: "pay the bill", steps: [], due: "Due: 29 December", his: true }]);
  memory.remember({ task: "pay the bill", done: "", next: "", finished: true });
  assert.equal(memory.notes()[0]?.due, undefined);
  memory.remember({ task: "pay the bill", done: "", next: "the card", finished: false });
  assert.deepEqual([memory.notes()[0]?.due, memory.notes()[0]?.his], [undefined, undefined]);
});

test("a full list drops finished tasks first, oldest first", () => {
  memory.remember({ task: "open 0", done: "", next: "x", finished: false });
  memory.remember({ task: "finished 1", done: "", next: "", finished: true });
  memory.remember({ task: "finished 2", done: "", next: "", finished: true });
  for (let n = 1; n <= 18; n++) memory.remember({ task: `open ${n}`, done: "", next: "x", finished: false });
  const tasks = memory.notes().map((one) => one.task);
  assert.equal(tasks.length, 20);
  assert.ok(tasks.includes("open 0") && tasks.includes("finished 2") && !tasks.includes("finished 1"));
  for (let n = 19; n <= 21; n++) memory.remember({ task: `open ${n}`, done: "", next: "x", finished: false });
  assert.equal(memory.notes().length, 20);
  assert.equal(memory.notes()[0]?.task, "open 21", "with nothing finished left, the oldest goes");
});
