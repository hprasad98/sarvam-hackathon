// Does "I'm done" end the call, and "the plates are done" not? Made-up lines, with the right answer written first.
import { confirmsDone } from "../src/decide.ts";
import { whatAbout } from "../src/habits.ts";

const account = { key: process.env.SARVAM_API_KEY ?? "" };
const kitchen = { en: "clean the kitchen", kn: "ಅಡುಗೆಮನೆ ಕ್ಲೀನ್ ಮಾಡು", hi: "रसोई साफ़ करो" };
const lines: Record<keyof typeof kitchen, { done: string[]; not: string[] }> = {
  en: {
    done: ["I'm done.", "It's done.", "Done.", "I'm done with it.", "Jambavan, I'm finished.", "The kitchen is clean now, all done.", "Okay, I completed the task."],
    not: ["Okay, the plates are done.", "One shelf done.", "I'm almost done.", "I'm done for today, I'll do the rest tomorrow.", "I'm so done with this, I can't do it.", "When I'm done I'll have some tea.", "Are you done with the bathroom, Ravi?", "Okay, bye.", "I need to get this done."],
  },
  kn: { done: ["ಮುಗೀತು.", "ಎಲ್ಲಾ ಮುಗಿಸಿದೆ.", "ಆಯ್ತು, ಕೆಲಸ ಮುಗೀತು."], not: ["ಪಾತ್ರೆ ಮುಗೀತು, ಈಗ ನೆಲ.", "ಇನ್ನೂ ಸ್ವಲ್ಪ ಇದೆ."] },
  hi: { done: ["हो गया।", "मैंने काम पूरा कर लिया।"], not: ["बर्तन हो गए, अब फर्श।", "थोड़ा बाकी है।"] },
};

const tries = (["en", "kn", "hi"] as const).flatMap((code) =>
  (["done", "not"] as const).flatMap((want) =>
    lines[code][want].map(async (heard) => {
      const { finished } = await whatAbout(heard, kitchen[code], "", account);
      const ok = finished === (want === "done");
      console.log(`${ok ? "ok  " : "MISS"} ${finished ? "done" : "not "} ${heard}`);
      return ok;
    }),
  ),
);
/** After he asked for one step. Written before any run, except the first two, which a person hit in a real call. */
const steps: [task: string, before: string, heard: string, want: "step" | "done"][] = [
  ["clean my desk", "Move everything into one pile first, then we'll sort it.", "I have done the pile up.", "step"],
  ["clean my desk", "Move everything into one pile first, then we'll sort it.", "Okay, I'm done.", "step"],
  ["pack my suitcase", "Okay, just lay out the shirts on the bed.", "Done, they're on the bed.", "step"],
  ["reply to my emails", "How about you open just the oldest one?", "It's open.", "step"],
  ["study for the maths test", "Try only the first question.", "Finished that one.", "step"],
  ["ಬಟ್ಟೆ ಮಡಚೋದು", "ಮೊದ್ಲು ಟವೆಲ್ ಮಾತ್ರ ಮಡಚು.", "ಟವೆಲ್ ಆಯ್ತು.", "step"],
  ["किताबें जमाना", "पहले बड़ी किताबें एक तरफ रखो।", "रख दीं।", "step"],
  ["pack my suitcase", "Okay, just lay out the shirts on the bed.", "The suitcase is packed and closed, all done.", "done"],
  ["reply to my emails", "How about you open just the oldest one?", "I've answered every email now, I'm finished.", "done"],
  ["ಬಟ್ಟೆ ಮಡಚೋದು", "ಮೊದ್ಲು ಟವೆಲ್ ಮಾತ್ರ ಮಡಚು.", "ಎಲ್ಲಾ ಬಟ್ಟೆ ಮಡಚಿ ಮುಗಿಸಿದೆ.", "done"],
  ["किताबें जमाना", "कैसा चल रहा है?", "हो गया, सब जम गईं।", "done"],
];
tries.push(
  ...steps.map(async ([task, before, heard, want]) => {
    const { finished, stepDone } = await whatAbout(heard, task, before, account);
    const got = finished ? "done" : stepDone ? "step" : "neither";
    console.log(`${got === want ? "ok  " : "MISS"} ${got} ${heard}`);
    return got === want;
  }),
  ...([["I have done the pile up.", false], ["The first shelf is done.", false], ["Yes.", true], ["No, I think we are good.", true], ["No, that's all.", true], ["नहीं, बस इतना ही।", true], ["ಇಲ್ಲ, ಅಷ್ಟೇ.", true], ["No.", false], ["No, there's more.", false], ["Yes, there's more.", false], ["Yes, everything's done.", true], ["No, still going.", false], ["There's still work, let's stop now.", true], ["ಇನ್ನೂ ಕೆಲಸ ಇದೆ, ಈಗ ನಿಲ್ಲಿಸೋಣ.", true], ["अभी थोड़ा बाकी है, कर रहा हूँ।", false]] as const).map(async ([heard, want]) => {
    const got = await confirmsDone(heard, "clean my desk", account);
    console.log(`${got === want ? "ok  " : "MISS"} ${got ? "ends" : "goes on"}, after "are we done?": ${heard}`);
    return got === want;
  }),
);
const results = await Promise.all(tries);
console.log(`${results.filter(Boolean).length}/${results.length} right.`);
if (results.includes(false)) process.exitCode = 1;
