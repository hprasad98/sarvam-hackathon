// Does he ask before giving advice when somebody only grumbles? Uses credits.
// Usage: node --env-file=.env quiet-test/grumble.ts [practice|real]
import { decide, onlyGrumbles, withCutoff } from "../src/decide.ts";
import { patient } from "../src/prepare.ts";

/** grumble = no advice yet: he offers help or stays quiet. answer = he replies. Written before any run. */
type Want = "grumble" | "answer";
type Try = [task: string, heard: string, want: Want, replying?: [asked: string, before: string]];

const KITCHEN: [string, string] = ["I'm stuck, where do I start?", "Start with the cups. Put them in the sink."];
const REPORT: [string, string] = ["what should I write first?", "Write one line about what went well."];
const DESK: [string, string] = ["ಎಲ್ಲಿಂದ ಶುರು ಮಾಡ್ಲಿ?", "ಮೊದ್ಲು ಆ ಕಪ್ ತೆಗ್ದಿಡು."];

const practice: Try[] = [
  ["clean my kitchen", "Ugh, this is never going to end.", "grumble"],
  ["do my tax papers", "I hate this so much.", "grumble"],
  ["fold laundry", "why is there always so much of it", "grumble"],
  ["write a report", "this is so boring", "grumble"],
  ["clean my desk", "oh for heaven's sake, not again", "grumble"],
  ["write a report", "I'm stuck, I don't know what comes next", "answer"],
  ["do my tax papers", "this is too much, I want to give up", "answer"],
  ["clean my kitchen", "it's never going to end, what should I do first?", "answer"],
  ["study chapter four", "I can't focus at all", "answer"],
  ["ಅಡುಗೆಮನೆ ಕ್ಲೀನ್ ಮಾಡೋದು", "ಅಯ್ಯೋ, ಇದು ಮುಗಿಯೋದೇ ಇಲ್ಲ", "grumble"],
  ["ರಿಪೋರ್ಟ್ ಬರೆಯೋದು", "ಥೂ, ಎಷ್ಟು ಬೋರ್ ಇದು", "grumble"],
  ["ರಿಪೋರ್ಟ್ ಬರೆಯೋದು", "ಮುಂದೆ ಏನ್ ಬರೀಬೇಕು ಗೊತ್ತಾಗ್ತಿಲ್ಲ", "answer"],
  ["ಬಟ್ಟೆ ಮಡಚೋದು", "ತುಂಬಾ ಇದೆ, ನನ್ ಕೈಲಿ ಆಗಲ್ಲ", "answer"],
  // Just after he helped
  ["clean my kitchen", "this is so annoying", "grumble", KITCHEN],
  ["clean my kitchen", "ugh, it's all so dirty", "grumble", KITCHEN],
  ["clean my kitchen", "there's still too much on the counter", "answer", KITCHEN],
  ["clean my kitchen", "that didn't work", "answer", KITCHEN],
];

/** Not used for tuning. */
const real: Try[] = [
  ["pack for a trip", "argh, this stupid zip", "grumble"],
  ["clean the bathroom", "this is taking forever", "grumble"],
  ["sort old photos", "god, what a mess", "grumble"],
  ["fix a bug in my code", "I'm so sick of this bug", "grumble"],
  ["reply to my landlord", "I really don't want to do this", "grumble"],
  ["study history", "how is there still so much left", "grumble"],
  ["pack for a trip", "I don't know what else to take", "answer"],
  ["clean the bathroom", "this isn't working, help me", "answer"],
  ["sort old photos", "there are thousands, I have no idea where to begin", "answer"],
  ["fix a bug in my code", "I've tried everything and I'm lost", "answer"],
  ["reply to my landlord", "can you give me the first line?", "answer"],
  ["study history", "I keep picking up my phone", "answer"],
  ["ಬ್ಯಾಗ್ ಪ್ಯಾಕ್ ಮಾಡೋದು", "ಛೇ, ಎಷ್ಟೊತ್ತು ಹಿಡಿಯುತ್ತಪ್ಪ ಇದು", "grumble"],
  ["ಟೇಬಲ್ ಕ್ಲೀನ್ ಮಾಡೋದು", "ಅಬ್ಬಾ, ಎಷ್ಟು ಗಲೀಜು", "grumble"],
  ["ಬಿಲ್ ಕಟ್ಟೋದು", "ಸಾಕಾಗ್ಹೋಯ್ತು ಇದ್ರಿಂದ", "grumble"],
  ["ಬ್ಯಾಗ್ ಪ್ಯಾಕ್ ಮಾಡೋದು", "ಎಲ್ಲಿಂದ ಶುರು ಮಾಡ್ಲಿ ಹೇಳು", "answer"],
  ["ಟೇಬಲ್ ಕ್ಲೀನ್ ಮಾಡೋದು", "ಏನೂ ತೋಚ್ತಿಲ್ಲ, ಸಿಕ್ಕಾಕೊಂಡಿದ್ದೀನಿ", "answer"],
  ["ಬಿಲ್ ಕಟ್ಟೋದು", "ಬರೀ ಫೋನ್ ನೋಡ್ತಾ ಕೂತಿದ್ದೀನಿ", "answer"],
  // Just after he helped
  ["write a report", "I hate writing these", "grumble", REPORT],
  ["write a report", "oh man, reports are the worst", "grumble", REPORT],
  ["write a report", "nothing went well this month", "answer", REPORT],
  ["write a report", "it's two pages and I only have half a page", "answer", REPORT],
  ["ಟೇಬಲ್ ಕ್ಲೀನ್ ಮಾಡೋದು", "ಥೂ, ಎಷ್ಟು ಧೂಳು", "grumble", DESK],
  ["ಟೇಬಲ್ ಕ್ಲೀನ್ ಮಾಡೋದು", "ಅಲ್ಲಿ ಕಪ್ ಇಡೋಕೆ ಜಾಗ ಇಲ್ಲ", "answer", DESK],
];

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("SARVAM_API_KEY is missing from .env");
const tries = process.argv[2] === "practice" ? practice : real;
let right = 0;
let advice = 0;
let before = 0;
for (let at = 0; at < tries.length; at += 5) {
  const some = tries.slice(at, at + 5);
  const got = await Promise.all(some.map(([task, heard, , replying]) => patient(() => decide({ task, minute: 8, before: replying?.[1] ?? "", heard, asked: replying?.[0] }, { key }))));
  got.forEach((decision, i) => {
    const [, heard, want] = some[i] as Try;
    const speaks = withCutoff(decision) === "speak";
    const does = !speaks ? "quiet" : onlyGrumbles(decision) ? "offer" : "answer";
    const good = (want === "answer") === (does === "answer");
    if (good) right++;
    if (want === "grumble" && does === "answer") advice++;
    if (want === "grumble" && speaks) before++;
    console.log(`${good ? "ok  " : "MISS"} want ${want.padEnd(7)} got ${does.padEnd(6)} (speak ${decision.probabilities.speak.toFixed(2)}, grumbling ${(decision.grumbling ?? 0).toFixed(2)}) ${heard}`);
  });
}
console.log(`\n${right}/${tries.length} right. Advice nobody asked for: ${advice}, and ${before} without this question.`);
