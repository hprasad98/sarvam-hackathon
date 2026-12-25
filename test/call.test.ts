import assert from "node:assert/strict";
import { test } from "node:test";
import { Call, isEcho, type Services, type ToBrowser } from "../src/call.ts";
import type { Action } from "../src/decide.ts";

function setup(action: Action, sure = 0.95, overrides: Partial<Services> = {}, checkInMs?: number) {
  const sent: ToBrowser[] = [];
  let sounds = 0;
  const call = new Call(
    "clean my desk",
    {
      decide: async () => ({ choice: action, probabilities: { quiet: 0, speak: 0, finish: 0, [action]: sure } }),
      confirmsDone: async () => true,
      chat: async () => "Start with the cups.",
      speak: async () => Buffer.from("sound"),
      ...overrides,
    },
    { send: (m) => sent.push(m), audio: () => sounds++ },
    { checkInMs },
  );
  const said = () => sent.flatMap((m) => (m.type === "say" ? [m.text] : []));
  return { call, sent, said, sounds: () => sounds };
}

test("opens with one first step", async () => {
  const { call, said, sounds } = setup("quiet");
  await call.begin();
  assert.deepEqual(said(), ["Start with the cups."]);
  assert.equal(sounds(), 1);
  await call.end();
});

test("stays quiet for muttering and says why", async () => {
  const { call, sent, said } = setup("quiet");
  await call.heard("where did this come from");
  assert.deepEqual(said(), []);
  assert.equal(sent[0]?.type === "heard" && sent[0].action, "quiet");
  await call.end();
});

test("stays quiet when unsure", async () => {
  const { call, said } = setup("speak", 0.6);
  await call.heard("not this one either");
  assert.deepEqual(said(), []);
  await call.end();
});

test("always answers to its name", async () => {
  const { call, said } = setup("quiet");
  await call.heard("Tara, how long has it been?");
  assert.equal(said().length, 1);
  await call.end();
});

test("asks before ending, then ends", async () => {
  const { call, sent, said } = setup("finish");
  await call.heard("okay bye");
  assert.equal(call.ended, false);
  assert.match(said()[0] ?? "", /are we done/i);
  call.played();
  await call.heard("yes");
  assert.equal(call.ended, true);
  assert.equal(sent.at(-1)?.type, "ended");
});

test("keeps going when you say you're not done", async () => {
  const { call } = setup("finish", 0.95, { confirmsDone: async () => false });
  await call.heard("okay bye");
  call.played();
  await call.heard("no, that was my phone");
  assert.equal(call.ended, false);
  await call.end();
});

test("stops talking when interrupted, but not by its own echo", async () => {
  const { call, sent } = setup("speak");
  await call.heard("I'm stuck");
  call.partial("start with the");
  assert.equal(sent.some((m) => m.type === "stop"), false);
  call.partial("wait hold on");
  assert.equal(sent.some((m) => m.type === "stop"), true);
  await call.end();
});

test("pausing drops a reply that was on its way", async () => {
  let release = (_: Buffer) => {};
  const { call, said } = setup("speak", 0.95, { speak: () => new Promise((resolve) => (release = resolve)) });
  const pending = call.heard("I'm stuck");
  await new Promise((resolve) => setImmediate(resolve));
  call.pause(true);
  release(Buffer.from("late"));
  await pending;
  assert.deepEqual(said(), []);
  await call.end();
});

test("checks in after a long silence", async () => {
  const { call, said } = setup("quiet", 0.95, {}, 20);
  call.played();
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.match(said()[0] ?? "", /still here/i);
  await call.end();
});

test("a failed service is reported and the call survives", async () => {
  const { call, sent } = setup("speak", 0.95, { chat: async () => { throw new Error("down"); } });
  await call.heard("I'm stuck");
  assert.equal(sent.at(-1)?.type, "error");
  assert.equal(call.ended, false);
  await call.end();
});

test("isEcho", () => {
  assert.equal(isEcho("the cups", "Start with the cups."), true);
  assert.equal(isEcho("I'm stuck", "Start with the cups."), false);
});
