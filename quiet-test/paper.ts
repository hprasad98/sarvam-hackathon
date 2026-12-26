// Usage: node --env-file=.env quiet-test/paper.ts [practice]
// Sends made-up letters, bills and notes to Document AI and checks the tasks that come back. Read the output too.
import { readFile } from "node:fs/promises";
import { Meter } from "../src/cost.ts";
import { languages } from "../src/language.ts";
import { readPaper } from "../src/paper.ts";

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("SARVAM_API_KEY is missing from .env");

interface Try {
  page: string;
  to: keyof typeof languages;
  /** Fewest and most tasks. */
  tasks: [number, number];
  /** Dates and amounts that must be there. */
  facts?: string[];
  /** Already done, only a fact, or somebody else's. */
  gone?: RegExp;
}

/** Every page is made up. The answers were written before the first run. The instructions were tuned on these only. */
const practice: Try[] = [
  { page: "library", to: "en", tasks: [2, 2], facts: ["5 January 2027", "40", "15 January 2027"] },
  { page: "library", to: "kn", tasks: [2, 2], facts: ["5 January 2027", "40", "15 January 2027"] },
  { page: "bill", to: "en", tasks: [1, 1], facts: ["8 January 2027", "1,284"], gone: /990/ },
  { page: "bill", to: "hi", tasks: [1, 1], facts: ["8 January 2027", "1,284"], gone: /990/ },
  { page: "notice", to: "en", tasks: [0, 0] },
  { page: "libraryKannada", to: "kn", tasks: [1, 2], facts: ["5 ಜನವರಿ 2027", "40"] },
  { page: "billKannada", to: "kn", tasks: [1, 1], facts: ["10 ಜನವರಿ 2027", "365"], gone: /310/ },
  { page: "schoolHindi", to: "hi", tasks: [1, 2], facts: ["4 जनवरी 2027", "150"] },
  { page: "notes", to: "en", tasks: [3, 3], facts: ["Friday"], gone: /bus|poster|6000/i },
  { page: "notes", to: "kn", tasks: [3, 3], facts: ["Friday"], gone: /ಬಸ್|ಪೋಸ್ಟರ್|6000/u },
  { page: "notesClub", to: "en", tasks: [2, 3], gone: /snack|photo|hall|500/i },
  { page: "notesKannada", to: "kn", tasks: [2, 2], facts: ["ಶುಕ್ರವಾರ"], gone: /ಬಸ್|ಪೋಸ್ಟರ್/u },
  { page: "dentist", to: "en", tasks: [1, 1], facts: ["9 January 2027", "600"], gone: /2025/ },
  { page: "dentist", to: "ta", tasks: [1, 1], facts: ["9 January 2027", "600"], gone: /2025/ },
  { page: "parcelTamil", to: "ta", tasks: [1, 2], facts: ["7 ஜனவரி 2027", "25"] },
  { page: "notesTrip", to: "en", tasks: [2, 2], facts: ["Thursday"], gone: /ticket|car|9000/i },
  { page: "notesTrip", to: "hi", tasks: [2, 2], facts: ["Thursday"], gone: /टिकट|(?<!\p{L}|\p{M})कार(?!\p{L}|\p{M})|9000/u },
  { page: "notesHindi", to: "hi", tasks: [2, 2], facts: ["बुधवार"], gone: /खाना|हॉल/u },
  { page: "thanks", to: "en", tasks: [0, 0] },
];
/** Never used for tuning. */
const real: Try[] = [
  { page: "warranty", to: "en", tasks: [1, 1], facts: ["12 January 2027"] },
  { page: "warranty", to: "bn", tasks: [1, 1], facts: ["12 January 2027"] },
  { page: "rentTelugu", to: "te", tasks: [1, 1], facts: ["6 జనవరి 2027", "850"] },
  { page: "notesWork", to: "en", tasks: [2, 2], facts: ["Wed"], gone: /login|budget|50000/i },
  { page: "notesWork", to: "ml", tasks: [2, 2], facts: ["Wed"], gone: /50000|ലോഗിൻ/u },
  { page: "notesMarathi", to: "mr", tasks: [1, 1], facts: ["शनिवारपर्यंत"], gone: /पोस्टर|हॉल/u },
];
const tries = process.argv[2] === "practice" ? practice : real;
const scripts: Record<string, RegExp> = { en: /\p{Script=Latin}/u, kn: /\p{Script=Kannada}/u, hi: /\p{Script=Devanagari}/u, ta: /\p{Script=Tamil}/u, te: /\p{Script=Telugu}/u, bn: /\p{Script=Bengali}/u, ml: /\p{Script=Malayalam}/u, mr: /\p{Script=Devanagari}/u };
const meter = new Meter();
let right = 0;

async function attempt({ page, to, tasks: [least, most], facts = [], gone }: Try): Promise<void> {
  const started = performance.now();
  const tasks = await readPaper(await readFile(new URL(`pages/${page}.jpg`, import.meta.url)), languages[to].code, { key: key ?? "", meter });
  const ms = Math.round(performance.now() - started);
  const written = tasks.flatMap((one) => [one.task, ...one.steps]);
  const found = tasks.map((one) => `${one.by ?? ""} ${one.amount ?? ""}`).join(" ");
  const problems = [
    (tasks.length < least || tasks.length > most) && `${tasks.length} tasks, wanted ${least} to ${most}`,
    ...facts.map((fact) => !found.includes(fact) && `no ${fact}`),
    gone?.test(`${written.join(" ")} ${found}`) && "kept something that isn't theirs to do",
    written.some((line) => !scripts[to]?.test(line)) && "wrong script",
    tasks.some((one) => !one.steps.length) && "a task without a first step",
  ].filter(Boolean);
  if (!problems.length) right++;
  console.log(`${problems.length ? `MISS (${problems.join(", ")})` : "ok  "} ${page} in ${to}  [${ms} ms]`);
  for (const one of tasks) console.log(`   ${one.task}  | ${one.by ?? "-"} | ${one.amount ?? "-"}\n${one.steps.map((step) => `      - ${step}`).join("\n")}`);
}

// Three at a time, to stay under the limit on requests.
const waiting = [...tries];
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let next = waiting.shift(); next; next = waiting.shift()) await attempt(next);
}));
console.log(`\n${right}/${tries.length} passed. All together ₹${meter.total.toFixed(2)}.`);
process.exitCode = right === tries.length ? 0 : 1;
