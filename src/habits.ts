// What the companion has learned about one person. The browser stores it and sends it with each call.
import type { Account } from "./cost.ts";
import { CUTOFF } from "./decide.ts";
import { ask, type Line } from "./sarvam.ts";
import { stopping } from "./decide.ts";

/** The only check-in gaps it may use, in minutes. public/habits.js has the same list. */
export const CHECK_IN_MINUTES = [3, 5, 8, 12, 20];

export type Helps = "step" | "talk" | "company";
export interface Habits {
  checkIn: number;
  /** The minute this person usually gets stuck, once there is a pattern. */
  stuckAt?: number | undefined;
  helps?: Helps | undefined;
}
export type Feedback = "less" | "more";
export type About = "stuck" | Feedback | "other";
export interface Heard {
  about: About;
  /** They say they are doing a different task now. */
  switched: boolean;
  /** They ask to be called or reminded later. */
  later?: boolean;
  /** They say the whole task is complete. */
  finished?: boolean;
  /** They did the small step he just asked for. The task goes on. */
  stepDone?: boolean;
  /** Clearly said to somebody else. */
  elsewhere?: boolean;
  /** "Only talk when I ask." */
  hush?: boolean;
  /** They have to stop, with work left. */
  leaves?: boolean;
}

/** Checks habits that came from the browser. Anything odd falls back to the default. */
export function toHabits(value: unknown): Habits {
  const { checkIn, stuckAt, helps } = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return {
    checkIn: CHECK_IN_MINUTES.find((minutes) => minutes === checkIn) ?? 8,
    stuckAt: typeof stuckAt === "number" && stuckAt >= 2 && stuckAt <= 60 ? Math.round(stuckAt) : undefined,
    helps: helps === "step" || helps === "talk" || helps === "company" ? helps : undefined,
  };
}

/** One step longer or shorter, within the list. */
export function shift(checkIn: number, feedback: Feedback): number {
  const at = CHECK_IN_MINUTES.indexOf(checkIn) + (feedback === "less" ? 1 : -1);
  return CHECK_IN_MINUTES[at] ?? checkIn;
}

export const howToHelp = (helps: Helps | undefined): string =>
  ({
    step: "\nWhat helps them most is one tiny step.",
    talk: "\nWhat helps them most is talking it through: ask one short question before you suggest anything.",
    company: "\nWhat helps them most is quiet company: reply in one sentence, under 12 words.",
    none: "",
  })[helps ?? "none"];

const REPEATS_CUTOFF = 0.7;
const routine = {
  type: "noul",
  instructions:
    "Is this clearly a task people do again and again, like going to the gym, practising a skill or doing a daily chore? Answer no for one-off jobs like cancelling a gas connection or sending a report, and when unsure.",
};

export async function repeats(task: string, account: Account): Promise<boolean> {
  const answer = await ask<{ routine: { noul: number } }>(task, { routine }, account);
  return answer.routine.noul >= REPEATS_CUTOFF;
}

const about = {
  type: "choice",
  instructions: "A person is working while a voice companion stays on the call. What are they telling the companion?",
  criteria: {
    stuck: "They are stuck, lost, overwhelmed, distracted or giving up on the task",
    less: "The companion talks too much, checks in too often, or should be quiet",
    more: "The companion should check in more often, or should have spoken up earlier",
    elsewhere: "They are talking to somebody else in the room or on the phone, or about a door, TV or music, or humming",
    other: "Anything else, such as a question, a detail about the task, or a greeting",
  },
};

/** Lower than the others: following someone to a new task by mistake is easy to put right. */
const SWITCH_CUTOFF = 0.6;
const switched = {
  type: "noul",
  instructions:
    "Does the person say that they themselves are now working on a different task, not the one named? The next part of the same task, a short distraction, a plan for later and talking to somebody else are not a different task.",
};

const LATER_CUTOFF = 0.7;
const later = {
  type: "noul",
  instructions:
    'Does the person want the companion to phone them or remind them later, not now? "Call me at 4" and "remind me later" do. Asking what the next step is or was, even with the word remind, calling somebody else, or doing something later themselves do not.',
};

/** High, because it ends the call. Real ones score above 0.9 and "the plates are done" near 0. */
const FINISHED_CUTOFF = 0.85;
const finished = {
  type: "noul",
  instructions:
    'Does the person tell the companion that the whole named task is now complete? "I\'m done", "it\'s done" and "finished!" do. Finishing one part or one item of it, being nearly done, stopping or giving up with some of it left, asking a question, or talking to somebody else do not.',
};

/** Talk meant for somebody else scored 0.5 to 0.92, and talk meant for him under 0.07. */
const ELSEWHERE_CUTOFF = 0.45;

/** Without it, "done" after "put it all in one pile" ended the call. */
const STEP_CUTOFF = 0.5;
const stepDone = {
  type: "noul",
  instructions:
    "Did the companion just ask for one small step, and is the person only saying that this step is done? Then more of the task is left. Saying the whole task, everything or all of it is done is not only the step.",
};

const HUSH_CUTOFF = 0.7;
const hush = {
  type: "noul",
  instructions: "Does the person ask the companion to stay silent and speak only when they ask or call it? Only saying that it checks in or talks too much is not that.",
};

/** "I have to stop now, the other pots are left" was once taken for a finished step. */
const LEAVES_CUTOFF = 0.7;

/** Reading a sentence out loud once counted as a finished step, and he talked over it. Knowing what he asked for hides some of these, and not knowing it hides others, so it is asked both ways. */
const READING_CUTOFF = 0.7;
const reading = {
  type: "noul",
  instructions:
    "Are these words the text itself that the person is writing or reading out, such as a sentence of an essay, letter or message, and not something they tell the companion?",
};

/** `before` is what he said last, so "done" can be told apart from "that step is done". */
export async function whatAbout(heard: string, task: string, before: string, account: Account): Promise<Heard> {
  const started = `Task they started with: "${task}"`;
  const words = `\nThe person said: "${heard}"`;
  const [answers, alone] = await Promise.all([
    ask<{ later: { noul: number }; stepDone: { noul: number }; hush: { noul: number }; stopping: { noul: number }; reading: { noul: number }; finished: { noul: number }; switched: { noul: number }; about: { choice: About | "elsewhere"; probabilities: Record<About | "elsewhere", number> } }>(
      `${started}${before ? `\nThe companion last said: "${before}"` : ""}${words}`,
      { about, switched, later, finished, stepDone, hush, stopping, reading },
      account,
    ),
    before ? ask<{ reading: { noul: number } }>(`${started}${words}`, { reading }, account) : undefined,
  ]);
  const { choice, probabilities } = answers.about;
  const text = Math.max(answers.reading.noul, alone?.reading.noul ?? 0) >= READING_CUTOFF;
  const step = !text && Boolean(before) && choice !== "elsewhere" && answers.stepDone.noul >= STEP_CUTOFF;
  return {
    about: choice !== "elsewhere" && probabilities[choice] >= CUTOFF ? choice : "other",
    switched: choice !== "elsewhere" && answers.switched.noul >= SWITCH_CUTOFF,
    later: choice !== "elsewhere" && answers.later.noul >= LATER_CUTOFF,
    stepDone: step,
    hush: choice !== "elsewhere" && answers.hush.noul >= HUSH_CUTOFF,
    leaves: !text && choice !== "elsewhere" && answers.stopping.noul >= LEAVES_CUTOFF,
    elsewhere: text || (choice === "elsewhere" && probabilities.elsewhere >= ELSEWHERE_CUTOFF),
    finished: !step && !text && choice !== "elsewhere" && answers.finished.noul >= FINISHED_CUTOFF,
  };
}

/** A short name for the task they moved to, in their own words. */
export async function nameTask(heard: string, chat: (system: string, lines: Line[]) => Promise<string>): Promise<string> {
  const name = await chat(
    `The person says which task they are doing now. Name that task in 2 to 5 words, in the language they used. Write only the name.
Example. "leave that, I'm doing the dishes now" -> do the dishes`,
    [{ role: "user", content: heard }],
  );
  return name.replace(/["“”.\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}
