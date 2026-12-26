// The squirrel: gets the way in ready before the ring. It prepares, and the person decides, finishes and sends.
import type { Account } from "./cost.ts";
import type { Language } from "./language.ts";
import { ask, chat } from "./sarvam.ts";

export type Kind = "message" | "outline" | "hands";
export interface Prepared {
  kind: Kind;
  /** Under two minutes. */
  first: string;
  /** For after a dodge. */
  smaller: string;
  lines: string[];
}
/** What the squirrel needs from Sarvam. */
export interface Helpers {
  kindOf(task: string): Promise<Kind>;
  write(instructions: string, task: string): Promise<string>;
  /** 0 to 1. Higher is better. */
  rateSteps(task: string, steps: string): Promise<number>;
  rateLines(task: string, draft: string): Promise<number>;
}

const TRIES = 3;
/** Good enough to stop trying. */
const GOOD = 0.8;
const MOST_LINES = 8;
/** Below this, Prism thinks the draft states things the person never said. */
const TRUSTED = 0.5;

const tidy = (text: unknown, most: number): string => (typeof text === "string" ? text.replace(/\*+|`+|^#+\s*/g, "").replace(/_{2,}|\[[^\]]*\]/g, "___").replace(/\s+/g, " ").trim().slice(0, most) : "");

/** Checks preparation that came from the model or the browser. */
export function toPrepared(value: unknown): Prepared | undefined {
  if (!value || typeof value !== "object") return undefined;
  const { kind, first, smaller, lines } = value as Record<string, unknown>;
  const ready = { first: tidy(first, 140), smaller: tidy(smaller, 140), lines: (Array.isArray(lines) ? lines : []).slice(0, MOST_LINES).map((line) => tidy(line, 240)).filter(Boolean) };
  if ((kind !== "message" && kind !== "outline" && kind !== "hands") || !ready.first || !ready.smaller) return undefined;
  return { kind, ...ready };
}

/** One line each, without bullets, numbers, or a line that is only a label. */
export const toLines = (text: string): string[] =>
  text
    .split("\n")
    .map((line) => tidy(line.replace(/^\s*(?:[-•*]\s+|\d+[.)]\s*)/, ""), 240))
    .filter((line) => /[\p{L}\p{N}_]/u.test(line))
    .slice(0, MOST_LINES);

/** The two steps, on two lines. */
export function toSteps(text: string): [string, string] | undefined {
  const lines = toLines(text);
  // Sometimes both come on one line, as two sentences.
  const pair = lines.length === 1 ? (lines[0] ?? "").split(/(?<=[.!?।])\s+/) : lines;
  const [first, smaller] = pair.map((line) => line.replace(/^[A-Z1-2]+\s*[:.]\s*/, "").replace(/^["“]|["”]$/g, ""));
  return first && smaller && first !== smaller ? [first, smaller] : undefined;
}

/** There is no hurry before a ring, so when Sarvam says "too many requests", wait and try again. */
export async function patient<T>(request: () => Promise<T>, waitMs = 1500): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await request();
    } catch (error) {
      if (attempt === 5 || !(error instanceof Error && / returned (429|5\d\d)/.test(error.message))) throw error;
      await new Promise((resolve) => setTimeout(resolve, waitMs * attempt * (0.7 + Math.random() * 0.6)));
    }
  }
}

/** Writes one at a time and stops at the first good one. Calls share the same limit on requests, so go easy. */
async function best<T>(write: () => Promise<T | undefined>, rate: (one: T) => Promise<number>): Promise<{ pick: T; score: number } | undefined> {
  let found: { pick: T; score: number } | undefined;
  for (let attempt = 0; attempt < TRIES && (found?.score ?? 0) < GOOD; attempt++) {
    const pick = await write();
    if (pick === undefined) continue;
    const score = await rate(pick);
    if (!found || score > found.score) found = { pick, score };
  }
  return found;
}

export async function prepare(task: string, how: Language["prepare"], helpers: Helpers): Promise<Prepared | undefined> {
  const kind = await helpers.kindOf(task);
  const [step, draft] = await Promise.all([
    best(async () => toSteps(await helpers.write(how.steps, task)), (pair) => helpers.rateSteps(task, pair.join("\n"))),
    best(
      async () => {
        const lines = toLines(await helpers.write(how[kind], task));
        return lines.length >= 3 ? lines : undefined;
      },
      (lines) => helpers.rateLines(task, lines.join("\n")),
    ),
  ]);
  if (!step) return undefined;
  // Better to bring only the first step than a draft that makes things up.
  return toPrepared({ kind, first: step.pick[0], smaller: step.pick[1], lines: draft && draft.score >= TRUSTED ? draft.pick : [] });
}

const kindQuestion = {
  type: "choice",
  instructions: "Somebody keeps putting off this task. What would they need to produce or do?",
  criteria: {
    message: "Write something to a person or company: an email, a letter, a reply, a complaint, a thank you note or an application",
    outline: "Work with words or information: write a report, essay, CV or slides, fill in a form, study, research, or plan an event or trip",
    hands: "Do something with their body or in a place: clean, cook, exercise, repair, pack, shop, make a phone call or run an errand",
  },
};
const invented = {
  type: "noul",
  instructions:
    "Does the draft claim something specific that the task does not say, such as what a message is about, where, when, why, how bad, how long, a name, a number, or what somebody wants? A blank written ___ is not a claim. An ordinary heading or an ordinary step for this task is not a claim.",
};
const fits = { type: "noul", instructions: "Is this useful, sensible help for exactly this task, and not general advice about how to write or work? If it has steps, they must be in a safe and sensible order, such as getting the pot before lighting the stove." };
const starts = {
  type: "noul",
  instructions: "Line 1 and line 2 are small actions. Are both easy, sensible and possible right now for this task, is each safe, with no flame, gas, heat or blade, does each really begin it, and is line 2 even easier than line 1?",
};

/** The real helpers. Everything they use is counted on the account. */
export function helpersFor(account: Account): Helpers {
  const noul = async (question: Record<string, unknown>, state: string) => (await patient(() => ask<{ q: { noul: number } }>(state, { q: question }, account))).q.noul;
  return {
    kindOf: async (task) => (await patient(() => ask<{ kind: { choice: Kind } }>(`Task: "${task}"`, { kind: kindQuestion }, account))).kind.choice,
    write: (instructions, task) => patient(() => chat(instructions, [{ role: "user", content: task }], account, 400)),
    rateSteps: (task, steps) => noul(starts, `Task: "${task}"\n\n${steps}`),
    rateLines: async (task, draft) => {
      const state = `Task: "${task}"\n\nDraft:\n${draft}`;
      const [made, useful] = await Promise.all([noul(invented, state), noul(fits, state)]);
      return Math.min(1 - made, useful);
    },
  };
}
