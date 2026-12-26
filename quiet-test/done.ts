// Does "I'm done" end the call, and "the plates are done" not? Made-up lines, with the right answer written first.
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
      const { finished } = await whatAbout(heard, kitchen[code], account);
      const ok = finished === (want === "done");
      console.log(`${ok ? "ok  " : "MISS"} ${finished ? "done" : "not "} ${heard}`);
      return ok;
    }),
  ),
);
const results = await Promise.all(tries);
console.log(`${results.filter(Boolean).length}/${results.length} right.`);
if (results.includes(false)) process.exitCode = 1;
