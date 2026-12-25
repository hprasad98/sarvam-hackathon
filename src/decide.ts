// Asks Sarvam Prism whether the companion should talk. When unsure, it stays quiet.
import { ask } from "./sarvam.ts";

export const CUTOFF = 0.7;

export type Action = "quiet" | "speak" | "finish";
export interface Moment {
  task: string;
  minute: number;
  before: string;
  heard: string;
}
export interface Decision {
  choice: Action;
  probabilities: Record<Action, number>;
}

const action = {
  type: "choice",
  instructions:
    "A voice companion is on a call with a person who is working. It should stay quiet unless it is needed. What should it do after the latest words?",
  criteria: {
    quiet:
      "The person is muttering, humming, thinking aloud, reading or dictating text, noting progress, or talking to somebody else",
    speak:
      "The person is asking the companion something, giving it feedback, or saying they are stuck, lost, distracted or giving up",
    finish: "The person says the whole task is complete, or that they want to stop for now",
  },
};

export async function decide({ task, minute, before, heard }: Moment, key: string): Promise<Decision> {
  const state = `Task: ${task}\nMinutes into the call: ${minute}\nCompanion last said: "${before}"\nLatest words heard by the microphone: "${heard}"`;
  const answers = await ask<{ action: Decision }>(state, { action }, key);
  return answers.action;
}

export const withCutoff = ({ choice, probabilities }: Decision, cutoff = CUTOFF): Action =>
  choice !== "quiet" && probabilities[choice] < cutoff ? "quiet" : choice;

/** After "are we done?", did the person say yes? */
export async function confirmsDone(heard: string, key: string): Promise<boolean> {
  const answers = await ask<{ done: { noul: number } }>(
    `Companion asked: "Are we done?"\nPerson answered: "${heard}"`,
    { done: { type: "noul", instructions: "Did the person confirm that they are done and want to end the call?" } },
    key,
  );
  return answers.done.noul >= CUTOFF;
}
