// Notices trouble nobody asks about. Looks at the last few mutters together, because one alone rarely shows that somebody needs help.
import type { Account } from "./cost.ts";
import { ask } from "./sarvam.ts";

export type Seen = "fine" | "struggling" | "drifting";
export interface Watched {
  choice: string;
  probabilities: Record<string, number>;
}

/** Sure enough to speak to somebody who didn't ask. */
const SURE = 0.7;

const seen = {
  type: "choice",
  instructions: "A person is doing a task alone and muttering to themselves. Taken together, what do their latest mutters show?",
  criteria: {
    working: "The task is moving along: naming, counting, reading, dictating, correcting a word, looking for something, or finding it",
    struggling: "The same thing keeps going wrong, or they are getting frustrated with the task or with themselves",
    drifting: "They have turned to something else for fun or rest, such as messages, videos, shopping, scores or lying down",
    talking: "They are talking to somebody else",
  },
};

export async function watch(task: string, muttered: string[], account: Account): Promise<Watched> {
  const answers = await ask<{ seen: Watched }>(`Task: ${task}\nTheir latest mutters, oldest first:\n${muttered.map((line) => `- "${line}"`).join("\n")}`, { seen }, account);
  return answers.seen;
}

const answer = {
  type: "choice",
  instructions: "A person seemed stuck or distracted, so a voice companion offered help. What are the person's next words?",
  criteria: {
    accepting: "Saying yes, asking to hear it, or admitting they were distracted",
    trouble: "Saying what is hard, that there is too much, or that they don't know what to do",
    refusing: "Saying no, not now, or that they are fine",
    muttering: "Talking to themselves while working, such as counting, or wondering where an object is",
    other_person: "Talking to somebody else",
  },
};

/** After an offer of help, does the person want it? */
export async function tookOffer(offer: string, heard: string, account: Account): Promise<boolean> {
  const { answer: got } = await ask<{ answer: { probabilities: { accepting: number; trouble: number } } }>(
    `Companion offered: "${offer}"\nThe person then said: "${heard}"`,
    { answer },
    account,
  );
  return got.probabilities.accepting + got.probabilities.trouble >= SURE;
}

/** Anything he isn't sure of counts as fine. */
export const sawTrouble = ({ choice, probabilities }: Watched): Seen =>
  (choice === "struggling" || choice === "drifting") && (probabilities[choice] ?? 0) >= SURE ? choice : "fine";
