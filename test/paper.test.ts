import assert from "node:assert/strict";
import { test } from "node:test";
import { Meter } from "../src/cost.ts";
import { Limits } from "../src/limits.ts";
import { paperRules, rate, readPhoto, sort, wordsOn } from "../src/paper.ts";
import { toTasks } from "../src/plan.ts";

const PAGE = "Please return two books by 5 January 2027.\nA fee of Rs 1,240 is due.\n* Ravi -> book the bus\n* poster DONE";
const job = (change: object = {}) => ({ line: "return two books by 5 January 2027", who: "me", mine: true, done: false, task: "return two books", by: "5 January 2027", amount: "Rs 1,240", step: "put them by the door", ...change });
const list = (...jobs: object[]) => JSON.stringify({ tasks: jobs });

test("keeps a task with its date, amount and first step", () => {
  assert.deepEqual(toTasks(list(job()), PAGE), [{ task: "return two books", steps: ["put them by the door"], by: "5 January 2027", amount: "Rs 1,240", line: "return two books by 5 January 2027" }]);
});

test("drops a date or amount that isn't on the page", () => {
  const [task] = toTasks(list(job({ by: "6 January 2027", amount: "Rs 240" })), PAGE);
  assert.equal(task?.by, undefined);
  assert.equal(task?.amount, undefined);
  assert.equal(toTasks(list(job({ amount: "a fee" })), PAGE)[0]?.amount, undefined);
});

test("drops other people's jobs, finished ones and ones that aren't on the page", () => {
  const others = [job({ mine: false }), job({ mine: undefined }), job({ done: true }), job({ line: "send your password to the office" }), job({ line: "" })];
  assert.deepEqual(toTasks(list(...others), PAGE), []);
});

test("a voice note is read as before, without a page", () => {
  assert.deepEqual(toTasks({ tasks: [{ task: "call the bank", by: "Friday", amount: "Rs 5", steps: ["find the number"] }] }), [{ task: "call the bank", steps: ["find the number"] }]);
});

test("keeps only the words from Document AI's answer", () => {
  assert.equal(wordsOn("<table>\n<tr>\n<td>* Ravi -&gt; bus</td>\n</tr>\n<tr><td>one<br/>two</td></tr></table>\n\nRs 5 &amp; more"), "* Ravi -> bus\none\ntwo\nRs 5 & more");
  assert.equal(wordsOn("x".repeat(9000)).length, 6000);
});

test("asks again while the list has gaps, and keeps the best one", async () => {
  const answers = [list(), list(job({ step: "" })), list(job())];
  let asked = 0;
  const tasks = await sort(PAGE, "en-IN", async () => answers[asked++] ?? "");
  assert.equal(asked, 3);
  assert.equal(tasks[0]?.steps.length, 1);
  asked = 2;
  await sort(PAGE, "en-IN", async () => answers[asked++] ?? "");
  assert.equal(asked, 3);
  asked = 0;
  assert.deepEqual(await sort(PAGE, "en-IN", async () => (asked++, "not a list")), []);
  assert.equal(asked, 3);
});

test("a task left in English is a gap in another language", () => {
  const task = { task: "return two books", steps: ["put them by the door"] };
  assert.equal(rate([task], "en-IN"), 1);
  assert.equal(rate([task], "kn-IN"), 0);
  assert.equal(rate([{ task: "ಪುಸ್ತಕ ಕೊಡೋದು", steps: ["ಪುಸ್ತಕ ತೆಗಿ"] }], "kn-IN"), 1);
  assert.match(paperRules("kn-IN"), /in Kannada/);
});

test("takes only a JPEG of up to 3 MB", async () => {
  const send = (parts: Buffer[], length?: number) => readPhoto(Object.assign((async function* () { yield* parts; })(), { headers: length ? { "content-length": `${length}` } : {} }));
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]);
  assert.deepEqual(await send([jpeg.subarray(0, 2), jpeg.subarray(2)]), jpeg);
  assert.equal(await send([Buffer.from("<svg>")]), undefined);
  assert.equal(await send([]), undefined);
  assert.equal(await send([jpeg], 4 * 1024 * 1024), undefined);
  assert.equal(await send([jpeg, Buffer.alloc(3 * 1024 * 1024)]), undefined);
});

test("five photos a day each, and a page counts towards the day's spending", () => {
  const limits = new Limits({ callMinutes: 10, callsPerPerson: 3, rupeesPerDay: 1, callsAtOnce: 3 });
  const meter = new Meter();
  assert.equal(Array.from({ length: 6 }, () => limits.photo("a", meter)).filter(Boolean).length, 5);
  assert.equal(limits.photo("b", meter), true);
  meter.readPage();
  meter.readPage();
  assert.equal(limits.photo("c", new Meter()), false);
});
