// Does he answer when somebody asks him for something without his name, and still leave other talk alone? Uses credits.
// Usage: node --env-file=.env quiet-test/requests.ts [practice|real|writing]
import { decide, withCutoff } from "../src/decide.ts";
import { patient } from "../src/prepare.ts";

/** Written before any run. quiet = said to somebody else, dictated, read out or muttered. */
type Try = [task: string, heard: string, want: "speak" | "quiet", replying?: [asked: string, before: string]];

const CUPS: [string, string] = ["where do I start?", "Start with the cups. Put them in the sink."];
const LINE: [string, string] = ["how do I start this?", "Try this: thank you for writing to me."];

const practice: Try[] = [
  ["reply to my landlord", "can you give me the first line?", "speak"], // missed in the grumbling test
  ["write a birthday message", "suggest a nicer word for happy", "speak"],
  ["write a report", "can you make that shorter?", "speak"],
  ["clean my kitchen", "tell me what to do next", "speak"],
  ["study chapter four", "could you ask me a question about it?", "speak"],
  ["ಮೇಲ್ ಬರೆಯೋದು", "ಮೊದಲ್ನೇ ಸಾಲು ಹೇಳ್ತೀಯಾ?", "speak"],
  ["ರಿಪೋರ್ಟ್ ಬರೆಯೋದು", "ಒಂದ್ ಒಳ್ಳೆ ಹೆಡ್ಡಿಂಗ್ ಕೊಡು", "speak"],
  ["reply to my landlord", "could you please send someone to fix the tap?", "quiet"],
  ["write to my bank", "please let me know which form you need", "quiet"],
  ["clean my kitchen", "can you pass me that cloth?", "quiet"],
  ["fold laundry", "Mum, can you give me five minutes?", "quiet"],
  ["study chapter four", "explain two causes of the flood, question three", "quiet"],
  ["write a report", "where did I put that file?", "quiet"],
  ["ಮೇಲ್ ಬರೆಯೋದು", "ದಯವಿಟ್ಟು ಬಿಲ್ ಕಳಿಸಿಕೊಡಿ", "quiet"],
  ["ಅಡುಗೆಮನೆ ಕ್ಲೀನ್ ಮಾಡೋದು", "ಅಮ್ಮಾ, ಆ ಬಟ್ಟೆ ಕೊಡ್ತೀಯಾ?", "quiet"],
  // Just after he helped
  ["clean my kitchen", "yeah okay, cups first", "quiet", CUPS],
  ["clean my kitchen", "alright, on it", "quiet", CUPS],
  ["clean my kitchen", "fine, that's the cups done, now the plates", "quiet", CUPS],
  ["ಅಡುಗೆಮನೆ ಕ್ಲೀನ್ ಮಾಡೋದು", "ಸರಿ, ಮಾಡ್ತೀನಿ", "quiet", CUPS],
  ["reply to my landlord", "can you say it another way?", "speak", LINE],
];

/** Not used for tuning. */
const real: Try[] = [
  ["write a cover letter", "how should I start this?", "speak"],
  ["write a cover letter", "give me a better way to say hardworking", "speak"],
  ["email my teacher", "can you help me with the ending?", "speak"],
  ["pack for a trip", "can you give me a short list?", "speak"],
  ["plan a small party", "what would you do first?", "speak"],
  ["study history", "can you explain that in simple words?", "speak"],
  ["clean my desk", "pick one thing for me to start with", "speak"],
  ["ಲೀವ್ ಲೆಟರ್ ಬರೆಯೋದು", "ಹೇಗ್ ಶುರು ಮಾಡೋದು ಅಂತ ಹೇಳ್ತೀಯಾ?", "speak"],
  ["ಲೀವ್ ಲೆಟರ್ ಬರೆಯೋದು", "ಇದನ್ನ ಇನ್ನೂ ಚಿಕ್ಕದಾಗಿ ಹೇಳು", "speak"],
  ["ಬ್ಯಾಗ್ ಪ್ಯಾಕ್ ಮಾಡೋದು", "ಏನೇನ್ ಬೇಕು ಅಂತ ಒಂದ್ ಲಿಸ್ಟ್ ಕೊಡು", "speak"],
  ["write a cover letter", "I would be glad if you could give me a chance", "quiet"],
  ["email my teacher", "could you please give me two more days", "quiet"],
  ["complain to the phone company", "can you explain why my bill went up", "quiet"],
  ["pack for a trip", "Ravi, can you give me the blue bag?", "quiet"],
  ["plan a small party", "hey, could you bring some chairs on Sunday?", "quiet"],
  ["clean my desk", "can you close the door please?", "quiet"],
  ["study history", "describe the main result of the war, five marks", "quiet"],
  ["clean my desk", "what is this cable even for?", "quiet"],
  ["write a cover letter", "no no, give the ball back to your sister", "quiet"],
  ["ಲೀವ್ ಲೆಟರ್ ಬರೆಯೋದು", "ದಯವಿಟ್ಟು ಎರಡು ದಿನ ರಜೆ ಕೊಡಿ", "quiet"],
  ["ಬ್ಯಾಗ್ ಪ್ಯಾಕ್ ಮಾಡೋದು", "ರವಿ, ಆ ಚಾರ್ಜರ್ ಕೊಡು", "quiet"],
  ["ಟೇಬಲ್ ಕ್ಲೀನ್ ಮಾಡೋದು", "ಸ್ವಲ್ಪ ಫ್ಯಾನ್ ಆಫ್ ಮಾಡ್ತೀಯಾ?", "quiet"],
  // Just after he helped
  ["clean my kitchen", "great, thanks, I'll do that", "quiet", CUPS],
  ["clean my kitchen", "yep, cups, got it", "quiet", CUPS],
  ["write a cover letter", "oh that's nice, I'll use that", "quiet", LINE],
  ["ಲೀವ್ ಲೆಟರ್ ಬರೆಯೋದು", "ಹಾಂ, ಚೆನ್ನಾಗಿದೆ, ಬರೀತೀನಿ", "quiet", LINE],
  ["write a cover letter", "give me a different one", "speak", LINE],
  ["write a cover letter", "can you make it sound less formal?", "speak", LINE],
];

/** The hardest kind: writing something, where a request can sound like a line of the text. Not used for tuning. */
const writing: Try[] = [
  ["reply to my aunt", "can you give me the last line?", "speak"],
  ["write to the school", "give me one polite sentence", "speak"],
  ["reply to a customer", "can you say that more kindly?", "speak"],
  ["write a thank-you note", "can you give me the opening?", "speak"],
  ["write to the school", "will you give me a few words for this?", "speak"],
  ["ಅತ್ತೆಗೆ ಮೆಸೇಜ್ ಬರೆಯೋದು", "ಕೊನೇ ಸಾಲು ಹೇಳ್ತೀಯಾ?", "speak"],
  ["ಸ್ಕೂಲಿಗೆ ಲೆಟರ್ ಬರೆಯೋದು", "ಇದನ್ನ ಸ್ವಲ್ಪ ಬದಲಾಯಿಸ್ತೀಯಾ?", "speak"],
  ["reply to my aunt", "can you give me your new address?", "quiet"],
  ["write to the school", "will you tell me when the fees are due?", "quiet"],
  ["reply to a customer", "can you send me a photo of the box?", "quiet"],
  ["write a thank-you note", "you gave me the best evening", "quiet"],
  ["ಅತ್ತೆಗೆ ಮೆಸೇಜ್ ಬರೆಯೋದು", "ನಿಮ್ ಹೊಸ ಅಡ್ರೆಸ್ ಕಳಿಸ್ತೀರಾ?", "quiet"],
  ["ಸ್ಕೂಲಿಗೆ ಲೆಟರ್ ಬರೆಯೋದು", "ಫೀಸ್ ಯಾವಾಗ ಕಟ್ಟಬೇಕು ತಿಳಿಸಿ", "quiet"],
];

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("SARVAM_API_KEY is missing from .env");
const tries = process.argv[2] === "practice" ? practice : process.argv[2] === "writing" ? writing : real;
let right = 0;
let missed = 0;
let needless = 0;
let before = 0;
for (let at = 0; at < tries.length; at += 5) {
  const some = tries.slice(at, at + 5);
  const got = await Promise.all(some.map(([task, heard, , replying]) => patient(() => decide({ task, minute: 8, before: replying?.[1] ?? "", heard, asked: replying?.[0] }, { key }))));
  got.forEach((decision, i) => {
    const [, heard, want] = some[i] as Try;
    const does = withCutoff(decision) === "quiet" ? "quiet" : "speak";
    if ((withCutoff({ ...decision, request: 0 }) === "quiet") === (want === "quiet")) before++;
    if (does === want) right++;
    else if (want === "speak") missed++;
    else needless++;
    console.log(`${does === want ? "ok  " : "MISS"} want ${want.padEnd(5)} got ${does.padEnd(5)} (speak ${decision.probabilities.speak.toFixed(2)}, request ${(decision.request ?? 0).toFixed(2)}) ${heard}`);
  });
}
console.log(`\n${right}/${tries.length} right, ${missed} missed, ${needless} needless interruptions. ${before} right without this question.`);
