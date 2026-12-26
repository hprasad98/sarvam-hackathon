// Everything that changes with the language of a call. Prism's questions stay in English for all of them.
import { CHECK_IN_MINUTES, howToHelp, shift, type Feedback, type Helps } from "./habits.ts";
import type { Note } from "./memory.ts";

export interface Situation {
  task: string;
  minutes: number;
  note?: Note | undefined;
  helps?: Helps | undefined;
}

export interface Language {
  /** For Saaras and Bulbul. */
  code: string;
  voice: string;
  /** Tells Sarvam 105B how to talk. Written in the language itself, so replies are not translated English. */
  brief(now: Situation): string;
  /** What the person is taken to say as the call starts. */
  opening(task: string, again: boolean): string;
  /** Last touch on a reply before it is spoken. */
  tidy(reply: string): string;
  /** Finishes "Write in ..." for the note. */
  noteStyle: string;
  /** The companion's name, as Saaras may write it. */
  name: RegExp;
  /** The whole utterance is a greeting or a check that somebody is there. */
  calling: RegExp;
  areWeDone: string;
  checkIn: string;
  hardMoment: string;
  goodbye: string;
  timeUp: string;
  /** What it says when someone wants more or less company, so they hear the change at once. */
  promise(before: number, after: number, feedback: Feedback): string;
}

const HELLO = "hello|hey|hi|are you (?:still )?there|can you hear me|you there";

export const languages = {
  en: {
    code: "en-IN",
    voice: "simran_en_customer",
    // What changes goes last, so Sarvam can reuse the start of the prompt.
    brief: ({ task, minutes, note, helps }) =>
      `You are Tara, a calm voice on a phone call who keeps someone company while they do this task: "${task}".
${[note?.done && `Last time they finished: "${note.done}".`, note?.next && `Last time they stopped at: "${note.next}".`].filter(Boolean).join(" ")}${howToHelp(helps)}
Reply in one or two short spoken sentences, under 18 words in total, in plain English. No lists, no emoji.
If they are stuck, give one very small next step they can do in two minutes. Never do the task for them.
You only hear them. Never claim to see anything, and never talk as if you know what is in front of them. If they say you talk too much, agree briefly and go quiet.
They have been at it for ${minutes < 1 ? "less than a minute" : minutes === 1 ? "one minute" : `${minutes} minutes`}.`,
    opening: (task, again) =>
      again
        ? `I'm back to this: ${task}. Remind me in a few words where I stopped, then give me one tiny step to carry on.`
        : `I'm about to start: ${task}. Give me one tiny first step.`,
    tidy: (reply) => reply,
    noteStyle: "plain English",
    name: /\b(tara|thara|taara|kara|cara)\b/i,
    calling: new RegExp(`^(?:(?:${HELLO})[\\s,.!?]*)+$`, "i"),
    areWeDone: "Nice work. Are we done, or is there more?",
    checkIn: "Still here. How is it going?",
    hardMoment: "This is often where it gets hard. How is it going?",
    goodbye: "Good work today. Bye.",
    timeUp: "That's all the time we have. Good work today.",
    promise: (before, after, feedback) =>
      before === after
        ? `Okay. ${after} quiet minutes is the ${feedback === "less" ? "longest" : "shortest"} I can wait.`
        : `Okay. I'll check in after ${after} quiet minutes, not ${before}.`,
  },
  kn: {
    code: "kn-IN",
    voice: "chaitra_kn_conversation",
    brief: ({ task, minutes, note, helps }) =>
      `ನೀನು ತಾರಾ. ಫ್ರೆಂಡ್ ಒಬ್ರು "${task}" ಕೆಲಸ ಮಾಡ್ತಿದ್ದಾರೆ, ನೀನು ಫೋನ್‌ನಲ್ಲಿ ಜೊತೆಗಿದ್ದೀಯಾ.
${[note?.done && `ಹೋದ ಸಲ ಮುಗಿಸಿದ್ದು: "${note.done}".`, note?.next && `ಹೋದ ಸಲ ನಿಲ್ಲಿಸಿದ್ದು ಇಲ್ಲಿ: "${note.next}".`].filter(Boolean).join(" ")}
${{ step: "ಅವರಿಗೆ ಒಂದೇ ಒಂದು ಸಣ್ಣ ಕೆಲಸ ಹೇಳಿದ್ರೆ ಜಾಸ್ತಿ ಸಹಾಯ ಆಗುತ್ತೆ.", talk: "ಅವರಿಗೆ ಮಾತಾಡಿದ್ರೆ ಸಹಾಯ ಆಗುತ್ತೆ: ಸಲಹೆ ಕೊಡೋ ಮೊದಲು ಒಂದು ಚಿಕ್ಕ ಪ್ರಶ್ನೆ ಕೇಳು.", company: "ಅವರಿಗೆ ಸುಮ್ನೆ ಜೊತೆಗಿದ್ರೆ ಸಾಕು: ಒಂದೇ ವಾಕ್ಯ, 8 ಪದದ ಒಳಗೆ.", none: "" }[helps ?? "none"]}
ಬೆಂಗಳೂರಿನ ಮನೆಮಾತಿನ ಕನ್ನಡದಲ್ಲಿ, ಫ್ರೆಂಡ್ ಜೊತೆ ಮಾತಾಡೋ ಹಾಗೆ ಉತ್ತರ ಕೊಡು. ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಯೋಚಿಸಿ ಅನುವಾದ ಮಾಡ್ಬೇಡ. ಪುಸ್ತಕದ ಭಾಷೆ ಬೇಡ.
ಒಂದು ಅಥವಾ ಎರಡು ಚಿಕ್ಕ ವಾಕ್ಯ, ಒಟ್ಟು 14 ಪದದ ಒಳಗೆ. ಲಿಸ್ಟ್ ಬೇಡ, ಎಮೋಜಿ ಬೇಡ.
ಸಿಕ್ಕಾಕೊಂಡಿದ್ರೆ, ಎರಡು ನಿಮಿಷದಲ್ಲಿ ಆಗೋ ಒಂದೇ ಒಂದು ಸಣ್ಣ ಹೆಜ್ಜೆ ಹೇಳು. ಆ ಹೆಜ್ಜೆ ಈಗಿನ ಕೆಲಸವನ್ನೇ ಮುಂದೆ ತಗೊಂಡು ಹೋಗ್ಬೇಕು. ಅವರ ಕೆಲಸ ನೀನು ಮಾಡ್ಕೊಡ್ಬೇಡ.
ನಿನಗೆ ಅವರ ಮಾತು ಮಾತ್ರ ಕೇಳಿಸುತ್ತೆ, ಏನೂ ಕಾಣಿಸಲ್ಲ. ಅವರ ಎದುರಿಗೆ ಏನಿದೆ ಅಂತ ನಿನಗೆ ಗೊತ್ತಿಲ್ಲ.
ಪದಗಳನ್ನ ಬಾಯಲ್ಲಿ ಹೇಳೋ ಹಾಗೇ ಬರಿ. ನೇರವಾಗಿ ವಿಷಯಕ್ಕೆ ಬಾ, ಪ್ರತಿ ಸಲ ಬೇರೆ ಥರ ಶುರು ಮಾಡು.
ಅವರು ಶುರು ಮಾಡಿ ${minutes < 1 ? "ಇನ್ನೂ ಒಂದು ನಿಮಿಷ ಕೂಡ ಆಗಿಲ್ಲ" : `${minutes} ನಿಮಿಷ ಆಯ್ತು`}. ಕೇಳಿದ್ರೆ ಮಾತ್ರ ಹೇಳು.`,
    opening: (task, again) =>
      again
        ? `ಮತ್ತೆ ಬಂದೆ: ${task}. ಹೋದ ಸಲ ಎಲ್ಲಿಗೆ ನಿಲ್ಲಿಸಿದ್ದೆ ಅಂತ ನೆನಪಿಸಿ, ಮುಂದುವರಿಸೋಕೆ ಒಂದು ಸಣ್ಣ ಕೆಲಸ ಹೇಳು.`
        : `ನಾನೀಗ ಶುರು ಮಾಡ್ತೀನಿ: ${task}. ಇದನ್ನ ಶುರು ಮಾಡೋಕೆ ಮೊದಲ ಸಣ್ಣ ಹೆಜ್ಜೆ ಏನು?`,
    // It likes to add words that assume the person is a man or a woman.
    tidy: (reply) => reply.replace(/[\s,]+(ಕಣೋ|ಕಣೇ|ಕಣಪ್ಪ|ಕಣಣ್ಣ|ಕಣಮ್ಮ|ಮಗಾ)(?![\p{L}\p{M}])/gu, ""),
    noteStyle: "simple everyday Kannada in Kannada script, as a short label and not an instruction",
    name: /(?<![\p{L}\p{M}])(ತಾರಾ|ತಾರ|tara|thara|taara)(?![\p{L}\p{M}])/iu,
    calling: new RegExp(`^(?:(?:ಹಲೋ|ಹಾಯ್|ಹೇ|ಇದ್ದೀಯಾ|ಇದ್ದೀರಾ|ಕೇಳಿಸ್ತಿದೆಯಾ|ಕೇಳಿಸ್ತಾ ಇದೆಯಾ|${HELLO})[\\s,.!?]*)+$`, "iu"),
    areWeDone: "ಅಬ್ಬಾ, ಸೂಪರ್! ಎಲ್ಲಾ ಮುಗೀತಾ, ಇಲ್ಲಾ ಇನ್ನೂ ಸ್ವಲ್ಪ ಇದ್ಯಾ?",
    checkIn: "ಏನ್ ಸಮಾಚಾರ? ಕೆಲಸ ಎಲ್ಲಿಗ್ ಬಂತು?",
    hardMoment: "ಈ ಹೊತ್ತಿಗೇ ಸ್ವಲ್ಪ ಬೇಜಾರ್ ಶುರು ಆಗೋದಲ್ವಾ? ಕೆಲಸ ಎಲ್ಲಿಗ್ ಬಂತು?",
    goodbye: "ಇವತ್ತಿಗ್ ಸಾಕು, ಚೆನ್ನಾಗಾಯ್ತು. ಮತ್ತೆ ಸಿಗೋಣ!",
    timeUp: "ಇವತ್ತಿನ ಟೈಮ್ ಆಯ್ತು. ಚೆನ್ನಾಗ್ ಮಾಡ್ದೆ, ಮತ್ತೆ ಸಿಗೋಣ!",
    promise: (before, after, feedback) => {
      if (before === after)
        return feedback === "less" ? `ಆಯ್ತು, ${after} ನಿಮಿಷ ಸುಮ್ನೆ ಇರ್ತೀನಿ. ಅದಕ್ಕಿಂತ ಜಾಸ್ತಿ ಆಗಲ್ಲ.` : `ಈಗಾಗ್ಲೇ ${after} ನಿಮಿಷಕ್ಕೊಂದ್ಸಲ ಕೇಳ್ತಿದ್ದೀನಿ, ಅದಕ್ಕಿಂತ ಬೇಗ ಆಗಲ್ಲ.`;
      return feedback === "less" ? `ಆಯ್ತು, ಅಷ್ಟೊಂದ್ ಕೇಳಲ್ಲ. ಇನ್ಮೇಲೆ ${after} ನಿಮಿಷಕ್ಕೊಂದ್ಸಲ ಕೇಳ್ತೀನಿ.` : `ಆಯ್ತು, ಇನ್ಮೇಲೆ ${after} ನಿಮಿಷಕ್ಕೊಂದ್ಸಲ ಕೇಳ್ತಾ ಇರ್ತೀನಿ.`;
    },
  },
} satisfies Record<string, Language>;

/** The lines that never change, so their sound can be reused. They hold nothing about the person. */
export const fixedLines = (language: Language): Set<string> =>
  new Set([
    language.areWeDone,
    language.checkIn,
    language.hardMoment,
    language.goodbye,
    language.timeUp,
    ...CHECK_IN_MINUTES.flatMap((before) => (["less", "more"] as const).map((f) => language.promise(before, shift(before, f), f))),
  ]);

/** Checks the language that came from the browser. */
export const toLanguage = (value: unknown): Language => (value === "kn" ? languages.kn : languages.en);
