import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Meter } from "../src/cost.ts";
import { Limits } from "../src/limits.ts";
import { toAsked, toEnglishName } from "../src/message.ts";

test("keeps only what a message needs from the browser", () => {
  assert.deepEqual(toAsked({ task: " tell the owner ", said: "The tap is leaking", others: ["dishes", 4, " "], extra: 1 }), { task: "tell the owner", said: "The tap is leaking", others: ["dishes"] });
  assert.equal(toAsked({ said: "no task" }), undefined);
  assert.equal(toAsked(undefined), undefined);
  assert.equal(toAsked({ task: "x".repeat(900), said: "y".repeat(9000) })?.said.length, 2000);
});

test("knows Odia by Sarvam's code for it", () => {
  assert.equal(toEnglishName("od-IN"), "Odia");
  assert.equal(toEnglishName("kn-IN"), "Kannada");
});

test("counts messages for each person, and what translating costs", () => {
  const limits = new Limits({ callMinutes: 10, callsPerPerson: 3, rupeesPerDay: 1, callsAtOnce: 3 });
  for (let n = 0; n < 20; n++) assert.equal(limits.message("a", new Meter()), true);
  assert.equal(limits.message("a", new Meter()), false);
  const meter = new Meter();
  assert.equal(limits.message("b", meter), true);
  meter.translated("x".repeat(1000));
  assert.equal(meter.total, 2);
  assert.equal(limits.message("c", new Meter()), false);
});

test("the server refuses other sites, odd requests and unknown languages, without calling Sarvam", async () => {
  const PORT = "3197";
  const server = spawn(process.execPath, [fileURLToPath(new URL("../src/server.ts", import.meta.url))], {
    env: { ...process.env, PORT, SARVAM_API_KEY: "not-a-real-key", RUPEES_PER_DAY: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  try {
    await new Promise((resolve) => server.stdout.once("data", resolve));
    const post = async (path: string, body: string, headers: Record<string, string> = { origin: `http://localhost:${PORT}` }): Promise<number> =>
      (await fetch(`http://localhost:${PORT}/message/${path}`, { method: "POST", body, headers })).status;
    assert.equal(await post("write", '{"task":"x"}', {}), 403);
    assert.equal(await post("write", "{}"), 400);
    assert.equal(await post("translate", '{"text":"hello","to":"xx"}'), 400);
    assert.equal(await post("translate", '{"text":"hello","to":"toString"}'), 400);
    assert.equal(await post("other", '{"task":"x"}'), 400);
    assert.equal(await post("write", '{"task":"x"}', { origin: `http://localhost:${PORT}`, "x-forwarded-for": "203.0.113.5" }), 429);
  } finally {
    server.kill();
  }
});
