import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test } from "node:test";
import WebSocket from "ws";
import { Meter } from "../src/cost.ts";
import { caller, Limits, readRules } from "../src/limits.ts";

const rules = { callMinutes: 10, callsPerPerson: 3, rupeesPerDay: 20, callsAtOnce: 3 };
const from = (remoteAddress: string, headers: Record<string, string> = {}, onRailway = false) =>
  caller({ headers: { host: "stay.example", ...headers }, socket: { remoteAddress } } as Parameters<typeof caller>[0], onRailway);

test("gives each person three calls a day, and starts again at midnight in India", () => {
  let now = Date.parse("2026-12-28T18:00:00Z"); // 11:30 PM in India
  const limits = new Limits(rules, () => now);
  const call = (person: string) => {
    const meter = new Meter();
    const refusal = limits.start(person, meter);
    limits.stop(meter);
    return refusal;
  };
  assert.deepEqual([call("a"), call("a"), call("a"), call("a"), call("b")], [undefined, undefined, undefined, "person", undefined]);
  now += 31 * 60_000;
  assert.equal(call("a"), undefined);
});

test("stops everybody once the day's credits are spent, even during a call", () => {
  let now = Date.parse("2026-12-28T10:00:00Z");
  const limits = new Limits(rules, () => now);
  const meter = new Meter();
  limits.start("a", meter);
  meter.spoke("x".repeat(9_999));
  assert.equal(limits.spentUp, false);
  meter.spoke("x");
  assert.equal(limits.spentUp, true);
  limits.stop(meter);
  assert.equal(limits.start("b", new Meter()), "day");
  now += 24 * 60 * 60_000;
  assert.equal(limits.start("b", new Meter()), undefined);
});

test("allows a few calls at once, and a refused call is not counted", () => {
  const limits = new Limits({ ...rules, callsAtOnce: 1, callsPerPerson: 1 });
  const first = new Meter();
  assert.equal(limits.start("a", first), undefined);
  assert.equal(limits.start("b", new Meter()), "busy");
  limits.stop(first);
  assert.equal(limits.start("b", new Meter()), undefined);
});

test("refuses to run with a limit that is not a number", () => {
  assert.deepEqual(readRules({}), rules);
  assert.equal(readRules({ RUPEES_PER_DAY: "0" }).rupeesPerDay, 0);
  assert.equal(readRules({ RUPEES_PER_DAY: " " }).rupeesPerDay, 20);
  assert.throws(() => readRules({ RUPEES_PER_DAY: "₹20" }), /RUPEES_PER_DAY/);
  assert.throws(() => readRules({ CALLS_PER_PERSON: "-1" }), /CALLS_PER_PERSON/);
});

test("knows the owner from a visitor, and doesn't trust a made-up address", () => {
  assert.equal(from("127.0.0.1", { host: "localhost:3000" }), undefined);
  assert.equal(from("::1", { host: "localhost:3000" }), undefined);
  assert.notEqual(from("127.0.0.1", { host: "localhost:3000", "x-forwarded-for": "203.0.113.5" }), undefined);
  assert.notEqual(from("127.0.0.1"), undefined);
  assert.equal(from("::ffff:10.0.0.2", { "x-forwarded-for": "1.1.1.1, 203.0.113.5" }), "203.0.113.5");
  assert.equal(from("198.51.100.7", { "x-forwarded-for": "1.1.1.1" }), "198.51.100.7");
  assert.equal(from("10.0.0.2", { "x-forwarded-for": "2001:db8:1:2:aaaa::1" }), from("10.0.0.2", { "x-forwarded-for": "2001:db8:1:2:bbbb:0:0:9" }));
  assert.notEqual(from("10.0.0.2", { "x-forwarded-for": "2001:db8:1:2::1" }), from("10.0.0.2", { "x-forwarded-for": "2001:db8:1:3::1" }));
});

test("the server tells visitors the limits, and turns them away without calling Sarvam", async () => {
  const PORT = "3997";
  const server = spawn(process.execPath, ["src/server.ts"], {
    env: { ...process.env, PORT, SARVAM_API_KEY: "not-a-real-key", RUPEES_PER_DAY: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  try {
    await new Promise((resolve) => server.stdout.once("data", resolve));
    const headers = { "x-forwarded-for": "203.0.113.5" };
    const shown = async (init?: RequestInit): Promise<unknown> => (await fetch(`http://localhost:${PORT}/limits`, init)).json();
    assert.deepEqual(await shown({ headers }), { callMinutes: 10, callsPerPerson: 3 });
    assert.deepEqual(await shown(), {});
    for (const path of ["/", "/limits", "/nothing-here"]) {
      const { headers: sent } = await fetch(`http://localhost:${PORT}${path}`);
      assert.equal(sent.get("x-content-type-options"), "nosniff");
      assert.match(sent.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
      assert.match(sent.get("permissions-policy") ?? "", /microphone=\(self\)/);
    }
    const socket = new WebSocket(`ws://localhost:${PORT}/call`, { origin: `http://localhost:${PORT}`, headers });
    const answer = new Promise<string>((resolve, reject) => socket.once("message", (data) => resolve(data.toString())).once("error", reject));
    socket.once("open", () => socket.send(JSON.stringify({ type: "start", task: "clean my desk" })));
    assert.deepEqual(JSON.parse(await answer), { type: "refused", message: "Today's free calls are used up. Please come back tomorrow." });
  } finally {
    server.kill();
  }
});

test("uses Railway's own header only on Railway", () => {
  const headers = { "x-real-ip": "203.0.113.5", "x-forwarded-for": "1.1.1.1" };
  assert.equal(from("100.64.0.3", headers, true), "203.0.113.5");
  assert.equal(from("100.64.0.3", headers), "1.1.1.1");
  assert.equal(from("100.64.0.3", {}, true), "100.64.0.3");
  assert.equal(from("100.64.0.3", { "x-real-ip": "someone" }, true), "100.64.0.3");
});

test("preparing counts towards the day, up to ten tasks a person", () => {
  const limits = new Limits(rules, () => Date.parse("2026-12-28T10:00:00Z"));
  const meter = new Meter();
  assert.deepEqual(Array.from({ length: 11 }, () => limits.prepare("a", meter)).filter(Boolean).length, 10);
  assert.equal(limits.prepare("b", meter), true);
  meter.spoke("x".repeat(10_000));
  assert.equal(limits.spentUp, true);
  assert.equal(limits.prepare("c", new Meter()), false);
});

test("sorting voice notes counts towards the day, up to ten a person", () => {
  const limits = new Limits(rules, () => Date.parse("2026-12-28T10:00:00Z"));
  const meter = new Meter();
  assert.equal(Array.from({ length: 11 }, () => limits.plan("a", meter)).filter(Boolean).length, 10);
  assert.equal(limits.prepare("a", meter), true);
  meter.dictated(2_400);
  assert.equal(limits.spentUp, true);
  assert.equal(limits.plan("b", new Meter()), false);
});
