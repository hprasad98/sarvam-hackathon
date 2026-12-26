// Usage: node --env-file=.env quiet-test/run.mjs [practice|real|replyPractice|replyReal|practiceKannada|realKannada]
import { writeFile } from "node:fs/promises";
import { decide, withCutoff } from "../src/decide.ts";
import { patient } from "../src/prepare.ts";
import * as english from "./moments.mjs";
import * as kannada from "./kannada.mjs";

const sets = { ...english, ...kannada };
const name = process.argv[2] ?? "practice";
const moments = sets[name];
const key = process.env.SARVAM_API_KEY;
if (!moments) throw new Error("Choose practice, real, replyPractice, replyReal, practiceKannada or realKannada");
if (!key) throw new Error("SARVAM_API_KEY is missing from .env");

const rows = [];
for (let i = 0; i < moments.length; i += 5) {
  rows.push(...(await Promise.all(moments.slice(i, i + 5).map(async (x) => {
    const started = performance.now();
    const answer = await patient(() => decide(x, { key }));
    const ms = Math.round(performance.now() - started);
    return { ...x, ...answer, ms, got: withCutoff(answer) };
  }))));
}

for (const r of rows) {
  const p = Object.entries(r.probabilities).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(", ") + (r.reply === undefined ? "" : `, reply ${r.reply.toFixed(2)}`);
  console.log(`${r.got === r.want ? "ok  " : "MISS"} want ${r.want.padEnd(6)} got ${r.got.padEnd(6)} (${p}) ${r.heard}`);
}
const right = rows.filter((r) => r.got === r.want).length;
const needless = rows.filter((r) => r.want === "quiet" && r.got !== "quiet").length;
const missed = rows.filter((r) => r.want !== "quiet" && r.got === "quiet").length;
const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
console.log(`\n${name}: ${right}/${rows.length} right, ${needless} needless interruptions, ${missed} missed`);
console.log(`Time per decision: typical ${ms[ms.length >> 1]} ms, slowest ${ms.at(-1)} ms.`);
if (name === "real") console.log(right >= 25 && needless <= 2 ? "PASS" : "FAIL", "(needs 25 right and at most 2 needless)");
if (name === "replyReal") console.log(right >= 23 && needless <= 2 ? "PASS" : "FAIL", "(needs 23 right and at most 2 needless)");
if (name === "realKannada") console.log(right >= 17 && needless <= 1 ? "PASS" : "FAIL", "(needs 17 right and at most 1 needless)");
await writeFile("results.json", JSON.stringify({ name, rows }, null, 2));
