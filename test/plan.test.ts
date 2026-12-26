import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test } from "node:test";
import WebSocket from "ws";
import { rules, toTasks } from "../src/plan.ts";

test("reads the model's list, also inside code fences", () => {
  const list = { tasks: [{ task: " clean the kitchen ", steps: ["Clear one corner of the counter"] }, { task: "call the bank" }] };
  const want = [{ task: "clean the kitchen", steps: ["Clear one corner of the counter"] }, { task: "call the bank", steps: [] }];
  assert.deepEqual(toTasks(JSON.stringify(list)), want);
  assert.deepEqual(toTasks("```json\n" + JSON.stringify(list) + "\n```"), want);
  assert.deepEqual(toTasks(list), want);
});

test("keeps at most 6 tasks and 5 steps, cut to length, with no control characters", () => {
  const many = Array.from({ length: 9 }, (_, n) => ({ task: `task ${n}`, steps: Array.from({ length: 9 }, (_, m) => `open ${n}.${m}`) }));
  const tasks = toTasks({ tasks: many });
  assert.equal(tasks.length, 6);
  assert.equal(toTasks({ tasks: many.slice(0, 1) })[0]?.steps.length, 5);
  const [long] = toTasks({ tasks: [{ task: "a\u0000b\n" + "x".repeat(300), steps: ["y".repeat(300)] }] });
  assert.equal(long?.task.length, 120);
  assert.ok(long?.task.startsWith("a b x"));
  assert.equal(long?.steps[0]?.length, 140);
});

test("drops repeated tasks and steps, and a step that only says the task again", () => {
  const tasks = toTasks({
    tasks: [
      { task: "Call the bank", steps: ["call the bank about my card", "Find the card", "find the card."] },
      { task: "call the bank!", steps: ["Open the app"] },
      { task: "Clean my desk", steps: ["clean the desk"] },
      { task: "बैंक को कॉल करना", steps: ["बैंक को कॉल करना"] },
    ],
  });
  assert.deepEqual(tasks, [
    { task: "Call the bank", steps: ["Find the card"] },
    { task: "Clean my desk", steps: [] },
    { task: "बैंक को कॉल करना", steps: [] },
  ]);
});

test("gives an empty list for anything odd", () => {
  for (const odd of [undefined, null, "", "sorry, I can't", "[1,2]", { tasks: "clean" }, { tasks: [null, 4, "clean", { steps: ["x"] }, { task: "  " }, { task: 7 }] }]) assert.deepEqual(toTasks(odd), []);
});

test("keeps every part the person named, even with several tasks", () => {
  const tasks = toTasks({ tasks: [{ task: "science fair", parts: ["finish the poster", "borrow a table"], steps: ["open the file"] }, { task: "buy milk", parts: [], steps: ["take a bag", "go out"] }] });
  assert.deepEqual(tasks, [{ task: "science fair", steps: ["finish the poster", "borrow a table"] }, { task: "buy milk", steps: ["take a bag"] }]);
});

test("takes a voice note only from this site, within the day's limits", async () => {
  const PORT = "3996";
  const server = spawn(process.execPath, ["src/server.ts"], {
    env: { ...process.env, PORT, SARVAM_API_KEY: "not-a-real-key", RUPEES_PER_DAY: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  try {
    await new Promise((resolve) => server.stdout.once("data", resolve));
    const first = (path: string, origin: string): Promise<string> =>
      new Promise((resolve) => {
        const socket = new WebSocket(`ws://localhost:${PORT}${path}`, { origin, headers: { "x-forwarded-for": "203.0.113.5" } });
        socket.on("message", (data) => resolve(data.toString()));
        socket.on("error", (error) => resolve(error.message));
      });
    const here = `http://localhost:${PORT}`;
    assert.match(await first("/note?language=kn", "https://elsewhere.example"), /403/);
    assert.match(await first("/elsewhere", here), /403/);
    assert.equal(await first("/note?language=kn", here), '{"type":"refused"}');
  } finally {
    server.kill();
  }
});

test("keeps one first step each when there are several tasks", () => {
  const several = toTasks({ tasks: [{ task: "book a ticket", steps: ["open the app", "pick a train"] }, { task: "water the plants", steps: ["fill the can"] }] });
  assert.deepEqual(several.map(({ steps }) => steps), [["open the app"], ["fill the can"]]);
  assert.equal(toTasks({ tasks: [{ task: "book a ticket", steps: ["open the app", "pick a train"] }] })[0]?.steps.length, 2);
});

test("keeps English steps away from a task in another script, but not the person's own words", () => {
  assert.deepEqual(toTasks({ tasks: [{ task: "ಗಿಡಗಳಿಗೆ ನೀರು", steps: ["take a can", "ನೀರು ತಗೋ"] }] }), [{ task: "ಗಿಡಗಳಿಗೆ ನೀರು", steps: ["ನೀರು ತಗೋ"] }]);
  assert.deepEqual(toTasks({ tasks: [{ task: "ಸ್ಪರ್ಧೆ", parts: ["checkpoint 2"] }] })[0]?.steps, ["checkpoint 2"]);
});

test("names the language in the rules", () => {
  assert.match(rules("kn-IN"), /speaks Kannada.*never in English/);
  assert.match(rules("or-IN"), /speaks Odia/);
  assert.doesNotMatch(rules("en-IN"), /never in English/);
});
