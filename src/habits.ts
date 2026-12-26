// What the companion has learned about one person. The browser stores it and sends it with each call.
import { CUTOFF } from "./decide.ts";
import { ask } from "./sarvam.ts";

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

/** What it says when someone wants more or less company, so they hear the change at once. */
export function promise(before: number, feedback: Feedback): string {
  const after = shift(before, feedback);
  if (after === before) return `Okay. ${after} quiet minutes is the ${feedback === "less" ? "longest" : "shortest"} I can wait.`;
  return `Okay. I'll check in after ${after} quiet minutes, not ${before}.`;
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
    other: "Anything else, such as a question, a detail about the task, or a greeting",
  },
};

export async function whatAbout(heard: string, key: string): Promise<About> {
  const answers = await ask<{ about: { choice: About; probabilities: Record<About, number> } }>(
    `The person said: "${heard}"`,
    { about },
    key,
  );
  const { choice, probabilities } = answers.about;
  return probabilities[choice] >= CUTOFF ? choice : "other";
}
