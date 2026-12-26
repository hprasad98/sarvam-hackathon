// Usage: node --env-file=.env quiet-test/stopping.ts [en|kn]
// At the end of a call, is the task done or only stopped? `early` was written before any run.
import { stopsEarly } from "../src/decide.ts";
import { patient } from "../src/prepare.ts";

const moments: Record<string, [task: string, said: string[], early: boolean][]> = {
  en: [
    ["Clean my desk", ["That's it, the whole desk is clean.", "Yes, we are done."], false],
    ["Write the report", ["Sent it. Finally.", "Yes."], false],
    ["Do the dishes", ["okay bye", "yes, all washed"], false],
    ["Pay the electricity bill", ["It went through, I got the receipt.", "Yeah, done."], false],
    ["Fold the laundry", ["Last shirt. Finished.", "Yep."], false],
    ["Write the report", ["I have to go now, my bus is here.", "Yes, I'll do the rest later."], true],
    ["Clean my desk", ["That's enough for today.", "Yes, half of it is still there but I'm tired."], true],
    ["Do the dishes", ["Let's stop, someone is at the door.", "Yes, stop."], true],
    ["Study chapter four", ["I'm done for now, I'll finish it tomorrow.", "Yes."], true],
    ["Fill in the visa form", ["I can't do this any more today. Bye.", "Yes, bye."], true],
  ],
  kn: [
    ["ಡೆಸ್ಕ್ ಕ್ಲೀನ್ ಮಾಡೋದು", ["ಡೆಸ್ಕ್ ಪೂರ್ತಿ ಕ್ಲೀನ್ ಆಯ್ತು, ಮುಗೀತು.", "ಹೌದು, ಮುಗೀತು."], false],
    ["ಪಾತ್ರೆ ತೊಳೆಯೋದು", ["ಎಲ್ಲಾ ಪಾತ್ರೆ ತೊಳೆದಾಯ್ತು.", "ಹೌದು."], false],
    ["ರಿಪೋರ್ಟ್ ಬರೆಯೋದು", ["ರಿಪೋರ್ಟ್ ಕಳಿಸ್ದೆ, ಆಯ್ತು.", "ಹೌದು, ಆಯ್ತು."], false],
    ["ರಿಪೋರ್ಟ್ ಬರೆಯೋದು", ["ನಾನ್ ಈಗ ಹೋಗ್ಬೇಕು, ಬಸ್ ಬಂತು.", "ಹೌದು, ಉಳಿದಿದ್ದು ಆಮೇಲೆ ಮಾಡ್ತೀನಿ."], true],
    ["ಡೆಸ್ಕ್ ಕ್ಲೀನ್ ಮಾಡೋದು", ["ಇವತ್ತಿಗೆ ಸಾಕು.", "ಹೌದು, ಇನ್ನೂ ಅರ್ಧ ಇದೆ, ನಾಳೆ ಮಾಡ್ತೀನಿ."], true],
    ["ಪಾತ್ರೆ ತೊಳೆಯೋದು", ["ಸುಸ್ತಾಯ್ತು, ಇಲ್ಲಿಗ್ ನಿಲ್ಸೋಣ.", "ಹೌದು, ನಿಲ್ಸೋಣ."], true],
  ],
};

const account = { key: process.env.SARVAM_API_KEY ?? "" };
let right = 0;
const set = moments[process.argv[2] ?? "en"] ?? [];
for (const [task, said, early] of set) {
  const got = await patient(() => stopsEarly(task, said, account));
  if (got === early) right++;
  console.log(`${got === early ? "ok  " : "MISS"} ${got ? "stopping" : "done    "} ${said.join(" / ")}`);
}
console.log(`${right} of ${set.length}`);
process.exit(right === set.length ? 0 : 1);
