// Asks Sarvam Prism whether the companion should talk. When unsure, it stays quiet.
import type { Account } from "./cost.ts";
import { ask } from "./sarvam.ts";

export const CUTOFF = 0.7;
/** For the follow-up question, only asked while the person and the companion are mid-conversation. */
export const REPLY_CUTOFF = 0.5;

export type Action = "quiet" | "speak" | "finish";
export interface Moment {
  task: string;
  minute: number;
  before: string;
  heard: string;
  /** What the person said before the companion answered, while that exchange is still fresh. */
  asked?: string | undefined;
}
export interface Decision {
  choice: Action;
  probabilities: Record<Action, number>;
  /** How likely it is that the person is answering the companion and needs a reply. */
  reply?: number;
  /** How likely it is that they are only grumbling, and want no advice yet. */
  grumbling?: number;
  /** How likely it is that they are asking the companion for something. */
  request?: number;
}

const action = {
  type: "choice",
  instructions:
    "A voice companion is on a call with a person who is working. It should stay quiet unless it is needed. What should it do after the latest words?",
  criteria: {
    quiet:
      "The person is muttering, humming, thinking aloud, grumbling because something fell, broke or is messy, wondering about an object they found or lost, reading or dictating text, noting progress, or talking to somebody else",
    speak:
      "The person is asking the companion something, giving it feedback, or saying they are stuck, lost, distracted or giving up",
    finish: "The person says the whole task is complete, or that they want to stop for now",
  },
};

const wants = {
  type: "choice",
  instructions: "A person is working while a voice companion listens. What are the person's latest words?",
  criteria: {
    help: "A question, a request, feedback for the companion, or saying they are stuck, lost, distracted, giving up, or don't know what to do",
    grumble: "Only a complaint, a sigh or swearing about the task, the mess or how long it takes, with no question and no request",
    other: "Anything else",
  },
};

const meantFor = {
  type: "choice",
  instructions:
    "A person works on a task alone with a voice helper on the line. The helper can only talk: it gives ideas, words, steps and explanations. Who are the latest words for?",
  criteria: {
    helper: "The voice helper: asking it for words, a line, an idea, a next step, an explanation or a change to what it said",
    no_request: "The voice helper, but only to agree, thank it, or say what they are doing now or have finished",
    person_nearby: "Somebody in the room or on the phone: asking them to pass, bring, fix or do something, or using their name",
    letter: "The reader of what is being written: a sentence that belongs word for word in the letter, message or form",
    page: "Nobody: reading out a question or text from a page",
    self: "Nobody: thinking aloud or muttering",
  },
};

const reply = {
  type: "choice",
  instructions: "The person asked the companion for help and it answered. What are the latest words?",
  criteria: {
    describing: "Telling the companion about their situation, a detail, or a problem with its suggestion",
    agreeing: "Agreeing, or saying they will do it",
    muttering: "Talking to themselves while working, such as wondering about an object, looking for something, or counting",
    text: "Reading or dictating text",
    other_person: "Talking to somebody else",
  },
};

export async function decide({ task, minute, before, heard, asked }: Moment, account: Account): Promise<Decision> {
  const state = `Task: ${task}\nMinutes into the call: ${minute}\nCompanion last said: "${before}"\nLatest words heard by the microphone: "${heard}"`;
  const exchange = `Task: ${task}\nPerson said: "${asked}"\nCompanion answered: "${before}"\nLatest words heard by the microphone: "${heard}"`;
  const [{ action: decision, wants: wanted, meantFor: listener }, followUp] = await Promise.all([
    ask<{ action: Decision; wants: { probabilities: { grumble: number } }; meantFor: { probabilities: { helper: number } } }>(state, { action, wants, meantFor }, account),
    asked ? ask<{ reply: { probabilities: { describing: number } } }>(exchange, { reply }, account) : undefined,
  ]);
  return {
    ...decision,
    ...(followUp && { reply: followUp.reply.probabilities.describing }),
    grumbling: wanted.probabilities.grumble,
    request: listener.probabilities.helper,
  };
}

/** Just after he spoke, a complaint may be an answer to him, so he has to be surer. */
const GRUMBLE_CUTOFF_REPLYING = 0.9;

/** Somebody who only grumbles gets an offer of help, not advice they didn't ask for. */
export const onlyGrumbles = ({ grumbling = 0, reply }: Decision): boolean => grumbling >= (reply === undefined ? CUTOFF : GRUMBLE_CUTOFF_REPLYING);

export function withCutoff({ choice, probabilities, reply = 0, request = 0 }: Decision, cutoff = CUTOFF): Action {
  if (choice !== "quiet" && probabilities[choice] >= cutoff) return choice;
  if (request >= CUTOFF) return "speak"; // the main question can take "can you give me the first line?" for dictated text
  if (reply < REPLY_CUTOFF) return "quiet";
  return choice === "finish" ? "finish" : "speak"; // it is going to talk anyway, so ask if they are done
}

/** They want to end the call. Is the task done, or are they leaving some of it for later? */
export async function stopsEarly(task: string, said: string[], account: Account): Promise<boolean> {
  const answers = await ask<{ early: { noul: number } }>(
    `Task: ${task}\nThe person's last words before the call ends:\n${said.map((line) => `- "${line}"`).join("\n")}`,
    { early: { type: "noul", instructions: "Is the person stopping while the task is still unfinished, for example because they had enough, have to go, or will do the rest later? Saying the task is complete is not stopping early." } },
    account,
  );
  return answers.early.noul >= 0.5;
}

/** "There's still work, let's stop now" isn't a yes to "are we done?", and he once answered it with another step. */
export const stopping = {
  type: "noul",
  instructions: "Does the person say they want to stop now or end the call, even with work left? Carrying on, or only saying that some of it is left, is not that.",
};

/**
 * After "are we done, or is there more?", did the person say they are done? "No, we're good" only means that with the whole
 * question, and a plain "yes" is clearer with the short one, so it asks both ways.
 */
export async function confirmsDone(heard: string, task: string, account: Account): Promise<boolean> {
  const after = (question: string) => ask<{ done: { noul: number }; stopping: { noul: number } }>(
    `Task: "${task}"\nCompanion asked: "${question}"\nPerson answered: "${heard}"`,
    { done: { type: "noul", instructions: "Did the person confirm that they are done and want to end the call? Saying only that one step or part is done, such as a pile, a shelf or a paragraph, does not confirm it." }, stopping },
    account,
  );
  const answers = await Promise.all([after("Are we done?"), after("Are we done, or is there more?")]);
  return Math.max(...answers.flatMap(({ done, stopping }) => [done.noul, stopping.noul])) >= CUTOFF;
}
