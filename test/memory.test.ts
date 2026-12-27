import assert from "node:assert/strict";
import { test } from "node:test";
import { Call, type Services, type ToBrowser } from "../src/call.ts";
import { languages } from "../src/language.ts";
import { parseNote, toNote, writeNote, toWins } from "../src/memory.ts";

function setup(overrides: Partial<Services> = {}, note?: { done: string; next: string }) {
  const sent: ToBrowser[] = [];
  const asked: { system: string; first: string }[] = [];
  const call = new Call(
    "clean my desk",
    {
      decide: async () => ({ choice: "quiet", probabilities: { quiet: 1, speak: 0, finish: 0 } }),
      stopsEarly: async () => false,
      repeats: async () => false,
      confirmsDone: async () => false,
      chat: async (system, lines) => {
        asked.push({ system, first: lines[0]?.content ?? "" });
        return "Start with the cups.";
      },
      speak: async () => Buffer.from("sound"),
      writeNote: async () => ({ done: "the drawer", next: "the cables" }),
      when: async () => undefined,
      book: async () => undefined,
      whatAbout: async () => ({ about: "other", switched: false }),
      nameTask: async () => "",
      watch: async () => "fine",
      tookOffer: async () => false,
      ...overrides,
    },
    { send: (m) => sent.push(m), audio: () => {} },
    { note },
  );
  return { call, sent, asked };
}

test("reads a note, however the model dresses it up", () => {
  const want = { done: "the drawer", next: "the cables" };
  assert.deepEqual(parseNote("Done: the drawer\nNext: the cables"), want);
  assert.deepEqual(parseNote("**Done:** the drawer\n- **Next:** the cables"), want);
  assert.deepEqual(parseNote("Done: nothing\nNext: the cables"), { done: "", next: "the cables" });
  assert.equal(parseNote("Done: nothing\nNext: Nothing."), undefined);
  assert.equal(parseNote("I cannot do that"), undefined);
});

test("does not trust what the browser sends", () => {
  assert.equal(toNote("text"), undefined);
  assert.equal(toNote({ done: 5, next: null }), undefined);
  assert.equal(toNote({ done: "x".repeat(5000) })?.done.length, 160);
  assert.equal(toNote({ next: "one\ntwo" })?.next, "one two");
});

test("writes no note when nobody spoke", async () => {
  const chat = async () => assert.fail("should not ask");
  assert.equal(await writeNote("clean my desk", [{ role: "assistant", content: "Start." }], chat, async () => true), undefined);
});

test("leaves out anything the person did not say they finished", async () => {
  const lines = [{ role: "user" as const, content: "okay" }];
  const chat = async (system: string) => (system.startsWith("You write") ? "Done: wrote a sentence\nNext: the heading" : "nothing");
  assert.deepEqual(await writeNote("report", lines, chat, async () => false), { done: "", next: "the heading" });
  assert.deepEqual(await writeNote("report", lines, chat, async () => true), { done: "wrote a sentence", next: "the heading" });
  assert.equal(await writeNote("report", lines, async (system) => (system.startsWith("You write") ? "Done: it\nNext: nothing" : "nothing"), async () => false), undefined);
});

test("tries again in the person's words when the first finished part fails the check", async () => {
  const chat = async (system: string) =>
    system.startsWith("You write") ? "Done: coiled the wires\nNext: the books" : system.includes("they finished") ? "sorted the cables" : "the books";
  const note = await writeNote("desk", [{ role: "user", content: "cables are sorted" }], chat, async (_, done) => done === "sorted the cables");
  assert.deepEqual(note, { done: "sorted the cables", next: "the books" });
});

test("prefers what the person said is left over the companion's suggestion", async () => {
  const chat = async (system: string) => (system.startsWith("You write") ? "Done: cables\nNext: tidy the plugs" : "the books");
  const note = await writeNote("desk", [{ role: "user", content: "only the books are left" }], chat, async () => true);
  assert.deepEqual(note, { done: "cables", next: "the books" });
});

test("sends the note before the call ends", async () => {
  const { call, sent } = setup();
  await call.end();
  assert.deepEqual(sent.map((m) => m.type), ["note", "report", "ended"]);
});

test("still ends when the note fails", async () => {
  const { call, sent } = setup({ writeNote: async () => Promise.reject(new Error("down")) });
  await call.end();
  assert.deepEqual(sent.map((m) => m.type), ["report", "ended"]);
});

test("ends only once, and writes nothing when the browser has gone", async () => {
  let notes = 0;
  const { call, sent } = setup({ writeNote: async () => void notes++ as undefined });
  call.drop();
  await call.end();
  assert.equal(notes, 0);
  assert.deepEqual(sent, []);
});

test("picks up from the last note", async () => {
  const { call, asked } = setup({}, { done: "the drawer", next: "the cables" });
  await call.begin();
  assert.match(asked[0]?.system ?? "", /the drawer.*the cables/s);
  assert.match(asked[0]?.first ?? "", /where I stopped/);
  call.drop();
  assert.doesNotMatch(languages.en.brief({ task: "clean my desk", minutes: 1 }), /Last time/);
});

test("reads a note written in Kannada", () => {
  assert.deepEqual(parseNote("Done: ಕೇಬಲ್ ಜೋಡಿಸಿದೆ\nNext: ಬುಕ್ಸ್"), { done: "ಕೇಬಲ್ ಜೋಡಿಸಿದೆ", next: "ಬುಕ್ಸ್" });
  assert.equal(parseNote("Done: ಏನೂ ಇಲ್ಲ\nNext: ಏನೂ ಉಳಿದಿಲ್ಲ."), undefined);
  assert.deepEqual(parseNote("Done:\nNext: ಬುಕ್ಸ್"), { done: "", next: "ಬುಕ್ಸ್" });
});

test("takes at most two short wins from the browser", () => {
  assert.deepEqual(toWins(["the kitchen", 4, "the tax papers"]), ["the kitchen"]);
  assert.deepEqual(toWins(["a", "b", "c"]), ["a", "b"]);
  assert.deepEqual(toWins("the kitchen"), []);
  assert.equal(toWins(["x".repeat(900)])[0]?.length, 160);
});

test("a note never says only when to call", async () => {
  const lines = [{ role: "user" as const, content: "the rest tomorrow at eleven" }];
  const chat = async (system: string) => (system.startsWith("You write") ? "Done: nothing\nNext: empty the box" : "the rest at eleven");
  const note = await writeNote("shelf", lines, chat, async () => true, "plain English", async (next) => !next.includes("eleven"));
  assert.deepEqual(note, { done: "", next: "empty the box" });
});
