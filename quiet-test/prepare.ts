// Usage: node --env-file=.env quiet-test/prepare.ts [practice|real|practiceKannada|realKannada]
// Tune only on the practice sets.
// Does the squirrel prepare made-up tasks well? Checks the form, then prints everything for a person to read.
import { Meter } from "../src/cost.ts";
import { languages } from "../src/language.ts";
import { helpersFor, prepare, type Helpers, type Kind } from "../src/prepare.ts";

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("SARVAM_API_KEY is missing from .env");

const practice: [string, Kind][] = [
  ["write the monthly report", "outline"], ["clean my desk", "hands"], ["reply to my landlord about the leak", "message"], ["do the dishes", "hands"],
  ["study for my chemistry exam", "outline"], ["go for a run", "hands"], ["fill in the visa form", "outline"], ["fold the laundry", "hands"],
  ["prepare slides for the team meeting", "outline"], ["fix the squeaky door", "hands"], ["update my CV", "outline"], ["cook dinner", "hands"],
  ["write a thank you note to my teacher", "message"], ["sort the cables in the drawer", "hands"], ["plan my sister's birthday", "outline"], ["call the dentist", "hands"],
  ["write a complaint about a late delivery", "message"], ["water the plants", "hands"], ["start my essay on rivers", "outline"], ["pack for the trip", "hands"],
];
const practiceKannada: [string, Kind][] = [
  ["ರಿಪೋರ್ಟ್ ಬರೆಯೋದು", "outline"], ["ರೂಮ್ ಕ್ಲೀನ್ ಮಾಡೋದು", "hands"], ["ಬಾಸ್‌ಗೆ ಇಮೇಲ್ ಕಳಿಸೋದು", "message"], ["ಪಾತ್ರೆ ತೊಳೆಯೋದು", "hands"], ["ಪರೀಕ್ಷೆಗೆ ಓದೋದು", "outline"],
  ["ಬಟ್ಟೆ ಮಡಚೋದು", "hands"], ["ರೆಸ್ಯೂಮ್ ಅಪ್‌ಡೇಟ್ ಮಾಡೋದು", "outline"], ["ಅಡುಗೆ ಮಾಡೋದು", "hands"], ["ಟ್ರಿಪ್ ಪ್ಲಾನ್ ಮಾಡೋದು", "outline"], ["ಗಿಡಗಳಿಗೆ ನೀರು ಹಾಕೋದು", "hands"],
];
const real: [string, Kind][] = [
  ["email my professor for an extension", "message"], ["mop the kitchen floor", "hands"], ["write my cover letter", "message"], ["revise for the history test", "outline"],
  ["iron my shirts", "hands"], ["write the minutes of today's meeting", "outline"], ["clean out the fridge", "hands"], ["tell my cousin I can't come to the wedding", "message"],
  ["make a budget for next month", "outline"], ["change the bedsheets", "hands"], ["write a blog post about cycling", "outline"], ["do my stretching exercises", "hands"],
  ["ask the bank to close my old account", "message"], ["take out the rubbish", "hands"], ["prepare for a job interview", "outline"], ["book a haircut by phone", "hands"],
  ["write a birthday message for my grandmother", "message"], ["fix a flat bicycle tyre", "hands"], ["plan the weekly menu", "outline"], ["organise my bookshelf", "hands"],
];
const realKannada: [string, Kind][] = [
  ["ಟೀಚರ್‌ಗೆ ರಜೆ ಲೆಟರ್ ಬರೆಯೋದು", "message"], ["ಅಡುಗೆಮನೆ ಒರೆಸೋದು", "hands"], ["ಮೀಟಿಂಗ್‌ಗೆ ಸ್ಲೈಡ್ಸ್ ಮಾಡೋದು", "outline"], ["ಬಟ್ಟೆ ಇಸ್ತ್ರಿ ಮಾಡೋದು", "hands"], ["ಫ್ರೆಂಡ್‌ಗೆ ಸಾರಿ ಮೆಸೇಜ್ ಕಳಿಸೋದು", "message"],
  ["ಮುಂದಿನ ತಿಂಗಳ ಬಜೆಟ್ ಮಾಡೋದು", "outline"], ["ಫ್ರಿಡ್ಜ್ ಕ್ಲೀನ್ ಮಾಡೋದು", "hands"], ["ಇತಿಹಾಸ ಪರೀಕ್ಷೆಗೆ ಓದೋದು", "outline"], ["ವಾಕಿಂಗ್ ಹೋಗೋದು", "hands"], ["ಪುಸ್ತಕದ ಶೆಲ್ಫ್ ಜೋಡಿಸೋದು", "hands"],
];
const sets = { practice, real, practiceKannada, realKannada };
const set = process.argv[2] ?? "practice";
if (!(set in sets)) throw new Error(`Choose one of: ${Object.keys(sets).join(", ")}`);
const tasks = sets[set as keyof typeof sets];
const inKannada = set.endsWith("Kannada");
const how = (inKannada ? languages.kn : languages.en).prepare;
const meter = new Meter();
let writes = 0;
const sarvam = helpersFor({ key, meter });
const counted: Helpers = { ...sarvam, write: (instructions, task) => (writes++, sarvam.write(instructions, task)) };
const count = (text: string) => text.split(/\s+/).length;

const rows: { task: string; problems: string[]; text: string; ms: number }[] = [];
for (let at = 0; at < tasks.length; at += 3) {
  rows.push(
    ...(await Promise.all(
      tasks.slice(at, at + 3).map(async ([task, want]) => {
        const started = performance.now();
        const ready = await prepare(task, how, counted).catch((error: Error) => void console.error(error.message));
        const ms = Math.round(performance.now() - started);
        if (!ready) return { task, problems: ["nothing usable"], text: "", ms };
        const all = [ready.first, ready.smaller, ...ready.lines].join(" ");
        const problems = [
          ready.kind !== want && `said ${ready.kind}, wanted ${want}`,
          count(ready.first) > 14 && "first step too long",
          count(ready.smaller) > 12 && "smaller step too long",
          inKannada && !/[\u0C80-\u0CFF]/.test(ready.first) && "not in Kannada",
          ready.lines.length < 3 && "no draft it trusts",
          /\b(19|20)\d\d\b|₹|\$|\[|@/.test(all) && "may have made something up",
        ].filter((problem) => typeof problem === "string");
        return { task, problems, text: `   ${ready.kind}\n   first:   ${ready.first}\n   smaller: ${ready.smaller}\n${ready.lines.map((line) => `   - ${line}`).join("\n")}`, ms };
      }),
    )),
  );
}
for (const { task, problems, text } of rows) console.log(`${problems.length ? `MISS (${problems.join(", ")})` : "ok  "} ${task}\n${text}`);
const right = rows.filter(({ problems }) => !problems.length).length;
const need = Math.ceil(tasks.length * 0.85);
console.log(`\n${right}/${tasks.length} passed the form checks. ${right >= need ? "PASS" : "FAIL"} (needs ${need}). Now read them: do they fit, and is anything made up?`);
console.log(`Typical wait ${rows.map(({ ms }) => ms).sort((a, b) => a - b)[rows.length >> 1]} ms. ${(writes / tasks.length).toFixed(1)} writing requests a task. All together ₹${meter.total.toFixed(3)}.`);
