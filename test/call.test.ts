import assert from "node:assert/strict";
import { test } from "node:test";
import { Call, isEcho, repeats, type Services, type ToBrowser } from "../src/call.ts";
import { onlyGrumbles, withCutoff, type Action, type Decision } from "../src/decide.ts";
import { languages } from "../src/language.ts";
import type { Note } from "../src/memory.ts";
import type { Prepared } from "../src/prepare.ts";

function setup(action: Action, sure = 0.95, overrides: Partial<Services> = {}, minuteMs?: number, more: { note?: Note; prepared?: Prepared } = {}) {
  const sent: ToBrowser[] = [];
  let sounds = 0;
  const call = new Call(
    "clean my desk",
    {
      decide: async () => ({ choice: action, probabilities: { quiet: 0, speak: 0, finish: 0, [action]: sure } }),
      stopsEarly: async () => false,
      repeats: async () => false,
      confirmsDone: async () => true,
      chat: async () => "Start with the cups.",
      speak: async () => Buffer.from("sound"),
      writeNote: async () => undefined,
      when: async () => undefined,
      book: async () => undefined,
      whatAbout: async () => ({ about: "other", switched: false }),
      nameTask: async () => "",
      watch: async () => "fine",
      tookOffer: async () => false,
      ...overrides,
    },
    { send: (m) => sent.push(m), audio: () => sounds++ },
    { minuteMs, ...more },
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

test("takes their word that it's done, without asking", async () => {
  // Even when Prism alone would have stayed quiet, as it did for "it's done".
  const { call, sent, said } = setup("quiet", 0.95, { whatAbout: async () => ({ about: "other", switched: false, finished: true }) });
  await call.heard("it's done");
  assert.deepEqual(said(), [languages.en.goodbye]);
  assert.equal(sent.some((m) => m.type === "ended" && m.finished), true);
});

test("finishing the step he asked for gets the next step, not a goodbye", async () => {
  let before = "";
  const { call, sent, said } = setup("quiet", 0.95, {
    whatAbout: async (_heard, _task, last) => {
      before = last;
      return { about: "other", switched: false, stepDone: true };
    },
  });
  await call.heard("I have done the pile");
  assert.equal(typeof before, "string");
  assert.equal(said().length, 1);
  assert.notEqual(said()[0], languages.en.goodbye);
  assert.equal(sent.some((m) => m.type === "ended"), false);
  assert.equal(sent.some((m) => m.type === "heard" && m.why === "You finished the step"), true);
  await call.end();
});

test("tells him the step is done, so he gives the next one", async () => {
  let asked = "";
  const { call } = setup("quiet", 0.95, {
    whatAbout: async () => ({ about: "other", switched: false, stepDone: true }),
    chat: async (_system, lines) => ((asked = lines.at(-1)?.content ?? ""), "Now the cups."),
  });
  await call.heard("the pile is done");
  assert.equal(asked, "the pile is done" + languages.en.stepDone);
  await call.end();
});

test("stays out of talk with somebody else, unless they say his name", async () => {
  const { call, said } = setup("speak", 0.95, { whatAbout: async () => ({ about: "other", switched: false, elsewhere: true }) });
  await call.heard("yes, that soap is forty rupees");
  assert.deepEqual(said(), []);
  await call.heard("Jambavan, what's next?");
  assert.equal(said().length, 1);
  await call.end();
});

test("speaks only when called once they ask for that", async () => {
  let hush = true;
  const { call, said } = setup("quiet", 0.95, { whatAbout: async () => ({ about: "other", switched: false, hush, stepDone: !hush }) });
  await call.heard("only talk when I ask");
  assert.deepEqual(said(), [languages.en.untilCalled]);
  hush = false;
  await call.heard("the first line is done");
  assert.equal(said().length, 1);
  await call.heard("Jambavan, what's next?");
  assert.equal(said().length, 2);
  await call.end();
});

test("asks to stop here, not whether it is all done, when they have to go", async () => {
  const { call, said } = setup("finish", 0.95, { whatAbout: async () => ({ about: "other", switched: false, stepDone: true, leaves: true }) });
  await call.heard("I have to stop now, half is left");
  assert.deepEqual(said(), [languages.en.stopNow]);
  await call.end();
});

for (const [action, words] of [["speak", "where did I put that file?"], ["finish", "right, that's that"]] as const) {
  test(`keeps a promise to stay quiet when it sounds like ${action}`, async () => {
    let hush = true;
    const { call, said } = setup(action, 0.95, { whatAbout: async () => ({ about: "other", switched: false, hush }) });
    await call.heard("only talk when I ask");
    hush = false;
    await call.heard(words);
    assert.deepEqual(said(), [languages.en.untilCalled]);
    await call.end();
  });
}

test("never reads a blank out loud", async () => {
  const { call, said } = setup("speak", 0.95, { chat: async () => "Go to the line marked ___ first." });
  await call.heard("what now?");
  assert.deepEqual(said(), ["Go to the line marked … first."]);
  await call.end();
});

test("the Done button finishes the task, even while paused, and only once", async () => {
  const { call, sent, said } = setup("quiet");
  call.pause(true);
  await Promise.all([call.done(), call.done()]);
  assert.deepEqual(said(), []);
  assert.deepEqual(sent.filter((m) => m.type === "ended").map((m) => m.type === "ended" && m.finished), [true]);
});

const grumble = async (): Promise<Decision> => ({ choice: "speak", probabilities: { quiet: 0, speak: 1, finish: 0 }, grumbling: 0.95 });

test("asks before giving advice when somebody only grumbles, then helps on a yes", async () => {
  let grumbling = true;
  const { call, said } = setup("speak", 0.95, {
    decide: async () => (grumbling ? grumble() : { choice: "quiet", probabilities: { quiet: 1, speak: 0, finish: 0 }, grumbling: 0 }),
    tookOffer: async () => true,
  });
  await call.heard("this is so annoying");
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(said(), [languages.en.oneStep]);
  grumbling = false;
  await call.heard("yes please");
  assert.deepEqual(said(), [languages.en.oneStep, "Start with the cups."]);
  await call.end();
});

test("doesn't offer again and again to somebody who keeps grumbling", async () => {
  const { call, said } = setup("speak", 0.95, { decide: grumble });
  for (const text of ["this is so annoying", "so boring", "what a mess"]) {
    await call.heard(text);
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.deepEqual(said(), [languages.en.oneStep]);
  await call.end();
});

test("answers when a grumble has his name in it", async () => {
  const { call, said } = setup("speak", 0.95, { decide: grumble });
  await call.heard("Jambavan, this is so annoying");
  assert.deepEqual(said(), ["Start with the cups."]);
  await call.end();
});

test("just after he spoke, only a clear grumble counts as one", () => {
  const heard: Decision = { choice: "speak", probabilities: { quiet: 0, speak: 1, finish: 0 }, grumbling: 0.8 };
  assert.equal(onlyGrumbles(heard), true);
  assert.equal(onlyGrumbles({ ...heard, reply: 0.9 }), false);
  assert.equal(onlyGrumbles({ ...heard, reply: 0.9, grumbling: 0.95 }), true);
});

test("answers a clear request, even when the main question took it for dictated text", () => {
  const heard: Decision = { choice: "quiet", probabilities: { quiet: 0.7, speak: 0.2, finish: 0.1 } };
  assert.equal(withCutoff({ ...heard, request: 0.9 }), "speak");
  assert.equal(withCutoff({ ...heard, request: 0.55 }), "quiet");
  assert.equal(withCutoff({ choice: "finish", probabilities: { quiet: 0, speak: 0.1, finish: 0.9 }, request: 0.9 }), "finish");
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
      stopsEarly: async () => false,
      repeats: async () => false,
      confirmsDone: async () => false,
      chat: async () => "Start with the cups.",
      speak: async () => Buffer.from("sound"),
      writeNote: async () => undefined,
      when: async () => undefined,
      book: async () => undefined,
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

test("a call-back opens with the step the ring showed, not the old note's", async () => {
  let asked = "";
  const { call } = setup("quiet", 0.95, { chat: async (_, lines) => ((asked = lines[0]?.content ?? ""), "Pick one book.") }, undefined, {
    note: { done: "the top shelf", next: "the books" },
    prepared: { kind: "hands", first: "Pick up one book", smaller: "Touch a book", lines: [] },
  });
  await call.begin();
  assert.match(asked, /Pick up one book/);
  await call.end();
});

test("asks whether you're done only once in a row", async () => {
  const { call, said } = setup("finish", 0.95, { confirmsDone: async () => false });
  await call.heard("okay bye");
  call.played();
  await call.heard("no wait, that's not all");
  assert.equal(said().filter((line) => /are we done/i.test(line)).length, 1);
  assert.equal(said().length, 2);
  await call.end();
});

test("says something new instead of repeating itself", async () => {
  const replies = ["How about one cup?", "Sure. How about one cup?", "Okay, grab the pen then."];
  const { call, said } = setup("speak", 0.95, { chat: async () => replies.shift() ?? "" });
  await call.heard("I'm stuck");
  call.played();
  await call.heard("still stuck");
  assert.deepEqual(said(), ["How about one cup?", "Okay, grab the pen then."]);
  await call.end();
});

test("knows a repeat from a new line, in Kannada too", () => {
  assert.equal(repeats("ಹಾಯ್! ಒಂದು ಕಪ್ ಎತ್ತಿಡ್ತೀಯಾ?", ["ಒಂದು ಕಪ್ ಎತ್ತಿಡ್ತೀಯಾ?"]), true);
  assert.equal(repeats("ಒಂದು ಕಪ್ ಎತ್ತಿಡು", ["ಒಂದು ಪೆನ್ ಎತ್ತಿಡು"]), false);
  assert.equal(repeats("Okay. Take the pen.", ["Okay. Take the cup."]), false);
});

test("offers tomorrow for a finished routine", async () => {
  const { call, sent } = setup("quiet", 0.95, { repeats: async (task) => task === "clean my desk" });
  await call.end(undefined, true);
  const over = sent.at(-1);
  assert.ok(over?.type === "ended" && over.finished && over.repeats);
});

test("never asks whether an unfinished task repeats", async () => {
  let asked = false;
  const { call } = setup("quiet", 0.95, { repeats: async () => (asked = true) });
  await call.end();
  assert.equal(asked, false);
});

test("skips tomorrow if the repeat check fails", async () => {
  const { call, sent } = setup("quiet", 0.95, { repeats: async () => Promise.reject(new Error("down")) });
  await call.end(undefined, true);
  const over = sent.at(-1);
  assert.ok(over?.type === "ended" && over.finished && !over.repeats);
});

test("offers tomorrow after a silent call, when the answer takes a moment", async () => {
  const { call, sent } = setup("quiet", 0.95, { repeats: () => new Promise((resolve) => setTimeout(() => resolve(true), 30)) });
  await call.done();
  const over = sent.at(-1);
  assert.ok(over?.type === "ended" && over.repeats);
});

test("still ends if the repeat check hangs", async () => {
  const { call, sent } = setup("quiet", 0.95, { repeats: () => new Promise<boolean>(() => {}) });
  await call.end(undefined, true);
  const over = sent.at(-1);
  assert.ok(over?.type === "ended" && over.finished && !over.repeats);
});

test("offers to call back when you stop before it's done", async () => {
  let asked: string[] = [];
  const { call, sent, said } = setup("finish", 0.95, { stopsEarly: async (_, words) => ((asked = words), true) });
  await call.heard("I have to go now");
  call.played();
  await call.heard("yes, I'll do the rest later");
  assert.deepEqual(asked, ["I have to go now", "yes, I'll do the rest later"]);
  assert.match(said().at(-1) ?? "", /call you back/i);
  const over = sent.at(-1);
  assert.equal(over?.type === "ended" && over.finished, false);
});

test("still ends when it can't tell whether you're stopping early, but doesn't call it finished", async () => {
  const { call, sent } = setup("finish", 0.95, { stopsEarly: async () => Promise.reject(new Error("down")) });
  await call.heard("all done");
  call.played();
  await call.heard("yes");
  const over = sent.at(-1);
  assert.equal(over?.type, "ended");
  assert.equal(over?.type === "ended" && over.finished, false);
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
      stopsEarly: async () => false,
      repeats: async () => false,
      confirmsDone: async () => true,
      chat: async (_, lines) => (systems.push(lines.map((line) => line.content).join("\n")), `Start with cup ${systems.length}.`),
      speak: async () => Buffer.from("sound"),
      writeNote: async () => undefined,
      when: async () => undefined,
      book: async () => undefined,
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
      stopsEarly: async () => false,
      repeats: async () => false,
      confirmsDone: async () => true,
      chat: async (_, lines) => (systems.push(lines.map((line) => line.content).join("\n")), "The cables are next."),
      speak: async () => Buffer.from("sound"),
      writeNote: async () => undefined,
      when: async () => undefined,
      book: async () => undefined,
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
