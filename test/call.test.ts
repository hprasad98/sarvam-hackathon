import assert from "node:assert/strict";
import { test } from "node:test";
import { Call, isEcho, type Services, type ToBrowser } from "../src/call.ts";
import { withCutoff, type Action } from "../src/decide.ts";

function setup(action: Action, sure = 0.95, overrides: Partial<Services> = {}, minuteMs?: number) {
  const sent: ToBrowser[] = [];
  let sounds = 0;
  const call = new Call(
    "clean my desk",
    {
      decide: async () => ({ choice: action, probabilities: { quiet: 0, speak: 0, finish: 0, [action]: sure } }),
      confirmsDone: async () => true,
      chat: async () => "Start with the cups.",
      speak: async () => Buffer.from("sound"),
      writeNote: async () => undefined,
      whatAbout: async () => ({ about: "other", switched: false }),
      nameTask: async () => "",
      watch: async () => "fine",
      tookOffer: async () => false,
      ...overrides,
    },
    { send: (m) => sent.push(m), audio: () => sounds++ },
    { minuteMs },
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
  await call.heard("Jambavan, how long has it been?");
  assert.equal(said().length, 1);
  await call.end();
});

test("answers a hello, but not a sentence that starts with one", async () => {
  for (const [text, replies] of [["Hello.", 1], ["Hello? Are you there?", 1], ["Hey, that's a nice pen", 0]] as const) {
    const { call, said } = setup("quiet");
    await call.heard(text);
    assert.equal(said().length, replies, text);
    await call.end();
  }
});

test("treats words soon after its answer as part of the conversation, but not later ones", async () => {
  let time = 0;
  const asked: (string | undefined)[] = [];
  const call = new Call(
    "clean my desk",
    {
      decide: async (moment) => {
        asked.push(moment.asked);
        const speak = moment.heard === "I'm stuck";
        return { choice: speak ? "speak" : "quiet", probabilities: { quiet: speak ? 0 : 1, speak: speak ? 1 : 0, finish: 0 } };
      },
      confirmsDone: async () => false,
      chat: async () => "Start with the cups.",
      speak: async () => Buffer.from("sound"),
      writeNote: async () => undefined,
      whatAbout: async () => ({ about: "other", switched: false }),
      nameTask: async () => "",
      watch: async () => "fine",
      tookOffer: async () => false,
    },
    { send: () => {}, audio: () => {} },
    { now: () => time },
  );
  time = 100_000;
  await call.heard("I'm stuck");
  call.played();
  time += 10_000;
  await call.heard("there are cables everywhere");
  time += 60_000;
  await call.heard("la la la");
  assert.deepEqual(asked, [undefined, "I'm stuck", undefined]);
  await call.end();
});

test("answers someone who is answering it, and stays quiet for a plain okay", () => {
  const quiet = { choice: "quiet" as const, probabilities: { quiet: 0.5, speak: 0.45, finish: 0.05 } };
  assert.equal(withCutoff({ ...quiet, reply: 0.79 }), "speak");
  assert.equal(withCutoff({ ...quiet, reply: 0.16 }), "quiet");
  assert.equal(withCutoff(quiet), "quiet");
  const nearlyDone = { choice: "finish" as const, probabilities: { quiet: 0.38, speak: 0.03, finish: 0.59 } };
  assert.equal(withCutoff({ ...nearlyDone, reply: 0.73 }), "finish");
  assert.equal(withCutoff({ ...nearlyDone, reply: 0.2 }), "quiet");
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
  const { call, said } = setup("quiet", 0.95, {}, 3);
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

test("reminds of each earlier win once: at the start, then when stuck", async () => {
  const systems: string[] = [];
  const call = new Call(
    "clean my desk",
    {
      decide: async () => ({ choice: "speak", probabilities: { quiet: 0, speak: 1, finish: 0 } }),
      confirmsDone: async () => true,
      chat: async (_, lines) => (systems.push(lines.map((line) => line.content).join("\n")), "Start with the cups."),
      speak: async () => Buffer.from("sound"),
      writeNote: async () => undefined,
      whatAbout: async (heard) => ({ about: heard.includes("stuck") ? "stuck" : "other", switched: false }),
      nameTask: async () => "",
      watch: async () => "fine",
      tookOffer: async () => false,
    },
    { send: () => {}, audio: () => {} },
    { wins: ["the tax papers", "the kitchen"] },
  );
  await call.begin();
  await call.heard("okay, what next?");
  await call.heard("I'm stuck");
  await call.heard("I'm stuck again");
  assert.deepEqual(systems.map((s) => [s.includes("the tax papers"), s.includes("the kitchen")]), [[true, false], [false, false], [false, true], [false, false]]);
  await call.end();
});

test("starts from the note when there is one, and keeps the win for a hard moment", async () => {
  const systems: string[] = [];
  const again = new Call(
    "clean my desk",
    {
      decide: async () => ({ choice: "quiet", probabilities: { quiet: 1, speak: 0, finish: 0 } }),
      confirmsDone: async () => true,
      chat: async (_, lines) => (systems.push(lines.map((line) => line.content).join("\n")), "The cables are next."),
      speak: async () => Buffer.from("sound"),
      writeNote: async () => undefined,
      whatAbout: async () => ({ about: "other", switched: false }),
      nameTask: async () => "",
      watch: async () => "fine",
      tookOffer: async () => false,
    },
    { send: () => {}, audio: () => {} },
    { note: { done: "the drawer", next: "the cables" }, wins: ["the tax papers"] },
  );
  await again.begin();
  assert.equal(systems[0]?.includes("the tax papers"), false);
  await again.end();
});
