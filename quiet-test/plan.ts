// Usage: node --env-file=.env quiet-test/plan.ts [kn]
// Speaks made-up voice notes, sends them to Dictate, and checks the list that comes back. Read the output too.
import { Meter } from "../src/cost.ts";
import { languages, type Language } from "../src/language.ts";
import { rules, toTasks } from "../src/plan.ts";
import { dictate, speak } from "../src/sarvam.ts";

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("SARVAM_API_KEY is missing from .env");

/** What is said, how many tasks to expect, and what is already done or somebody else's. Written before the first run. */
const notes: Record<"en" | "kn", [string, number, RegExp?][]> = {
  en: [
    ["I need to clean the kitchen, call the bank about my card, and finish my history essay. I already paid the rent.", 3, /rent/i],
    ["Um, so, I have to reply to my landlord, and water the plants. My brother will take out the rubbish.", 2, /rubbish|brother/i],
    ["I really have to pack my suitcase for the trip.", 1],
    ["I have the coding contest this week, and also I need to complete checkpoint two for it. And I have to call the plumber.", 2],
    ["I have to tell the owner the kitchen tap is leaking, and the dishes are piling up.", 2],
    ["There's my sister's wedding. I have to book the hall and send the invitations.", 1],
  ],
  kn: [
    ["ಅಡುಗೆಮನೆ ಕ್ಲೀನ್ ಮಾಡಬೇಕು, ಬ್ಯಾಂಕ್‌ಗೆ ಫೋನ್ ಮಾಡಬೇಕು, ಮತ್ತೆ ರಿಪೋರ್ಟ್ ಬರೀಬೇಕು. ಬಾಡಿಗೆ ಆಗಲೇ ಕಟ್ಟಿದ್ದೀನಿ.", 3, /ಬಾಡಿಗೆ/u],
    ["ಗಿಡಗಳಿಗೆ ನೀರು ಹಾಕಬೇಕು, ಆಮೇಲೆ ಟೀಚರ್‌ಗೆ ಇಮೇಲ್ ಕಳಿಸಬೇಕು. ಕಸ ನನ್ನ ತಮ್ಮ ಹೊರಗೆ ಹಾಕ್ತಾನೆ.", 2, /ಕಸ|ತಮ್ಮ/u],
    ["ಓನರ್‌ಗೆ ನಲ್ಲಿ ಸೋರ್ತಿದೆ ಅಂತ ಹೇಳ್ಬೇಕು, ಪಾತ್ರೆ ಬೇರೆ ರಾಶಿ ಬಿದ್ದಿದೆ.", 2],
    ["ಟ್ರಿಪ್‌ಗೆ ಸೂಟ್‌ಕೇಸ್ ಪ್ಯಾಕ್ ಮಾಡಬೇಕು.", 1],
    ["ಈ ವಾರ ಕೋಡಿಂಗ್ ಸ್ಪರ್ಧೆ ಇದೆ, ಅದಕ್ಕೆ ಎರಡನೇ ಹಂತ ಮುಗಿಸಬೇಕು. ಆಮೇಲೆ ಪ್ಲಂಬರ್‌ಗೆ ಫೋನ್ ಮಾಡಬೇಕು.", 2],
  ],
};
const code = process.argv[2] === "kn" ? "kn" : "en";
const language: Language = languages[code];
const script = code === "kn" ? /\p{Script=Kannada}/u : /\p{Script=Latin}/u;
const meter = new Meter();
const account = { key, meter };
let right = 0;

// All at once, because each note takes as long as saying it.
const tries = notes[code].map(async ([said, want, gone]) => {
  const sound = await speak(said, language, account, "linear16");
  let shown = 0;
  const note = dictate(() => shown++, language.hears ?? language.code, rules(language.hears ?? language.code), account);
  for (let at = 0; at < sound.length; at += 3200) {
    note.hear(sound.subarray(at, at + 3200));
    await new Promise((resolve) => setTimeout(resolve, 100)); // as fast as somebody speaks
  }
  const started = performance.now();
  const tasks = toTasks(await note.finish());
  const ms = Math.round(performance.now() - started);
  const steps = tasks.flatMap((task) => task.steps);
  const problems = [
    tasks.length !== want && `${tasks.length} tasks, wanted ${want}`,
    [...tasks.map((task) => task.task), ...steps].some((line) => !script.test(line)) && "wrong script",
    gone && gone.test([...tasks.map((task) => task.task), ...steps].join(" ")) && "kept something that isn't theirs to do",
    shown < 2 && "no words while speaking",
    want === 1 && steps.length < 2 && "one task, not split",
  ].filter(Boolean);
  if (!problems.length) right++;
  console.log(`${problems.length ? `MISS (${problems.join(", ")})` : "ok  "} ${said}  [${ms} ms]`);
  for (const { task, steps } of tasks) console.log(`   ${task}\n${steps.map((step) => `      - ${step}`).join("\n")}`);
});
await Promise.all(tries);
console.log(`\n${right}/${notes[code].length} passed. All together ₹${meter.total.toFixed(3)}.`);
process.exitCode = right === notes[code].length ? 0 : 1;
