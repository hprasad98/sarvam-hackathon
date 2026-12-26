// What the companion has learned about one person. The browser stores it and sends it with each call.
import type { Account } from "./cost.ts";
import { CUTOFF } from "./decide.ts";
import { ask, type Line } from "./sarvam.ts";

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
    "Is the person asking the companion to call them, ring them or remind them at a later time? Saying they will call somebody else, or do something later themselves, is not asking the companion.",
};

export async function whatAbout(heard: string, task: string, account: Account): Promise<Heard> {
  const answers = await ask<{ later: { noul: number }; switched: { noul: number }; about: { choice: About | "elsewhere"; probabilities: Record<About | "elsewhere", number> } }>(
    `Task they started with: "${task}"\nThe person said: "${heard}"`,
    { about, switched, later },
    account,
  );
  const { choice, probabilities } = answers.about;
  return {
    about: choice !== "elsewhere" && probabilities[choice] >= CUTOFF ? choice : "other",
    switched: choice !== "elsewhere" && answers.switched.noul >= SWITCH_CUTOFF,
    later: choice !== "elsewhere" && answers.later.noul >= LATER_CUTOFF,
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
