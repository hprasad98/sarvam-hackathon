// The short note that lets the next call pick up where this one stopped. The browser stores it, not the server.
import type { Account } from "./cost.ts";
import { CUTOFF } from "./decide.ts";
import { ask, type Line } from "./sarvam.ts";

export interface Note {
  /** What the person said they finished. */
  done: string;
  /** Where they stopped, or what is left. */
  next: string;
}

const MAX = 160;

const writer = (style: string) => `You write a short note after a call, so the next call can pick up where the person stopped.
Answer with exactly two lines and nothing else:
Done: what the person said they finished
Next: what the person said is left. Only if they did not say, the last step they had not finished
Each line is under 12 words, in ${style}, without "I" or "they".
Leave out muttering, talk with other people, names and private details.
If there is nothing to write on a line, write the English word "nothing" on it.
"okay", "sure" or "fine" only means they heard the suggestion. It never means the step is finished.
Example. Companion: Sweep the floor. Person: okay. -> Done: nothing. Next: sweep the floor
Example. Companion: Sweep the floor. Person: I did that. -> Done: swept the floor. Next: nothing`;

// Asked without the companion's words, because the note writer tends to prefer them.
const left = (style: string) => `You read what a person said out loud while working on a task.
In under 12 words, write in ${style} what they said is still left to do. Do not add advice.
If they did not say what is left, write the English word "nothing". Write only the answer.
Example. "the floor is swept" "just the windows now" -> the windows
Example. "I'm stuck" "okay" -> nothing`;

// The second try, when the first "done" borrowed the companion's words and failed the check.
const finished = (style: string) => `You read what a person said out loud while working on a task.
In under 12 words, write in ${style} what they said they finished, in their own words.
If they did not say they finished anything, write the English word "nothing". Write only the answer.
Example. "the floor is swept" "just the windows now" -> swept the floor
Example. "I'm stuck" "okay" -> nothing`;

const clean = (text: unknown): string => {
  const line = typeof text === "string" ? text.replace(/\s+/g, " ").trim().slice(0, MAX) : "";
  return /^(nothing|none|n\/a|ಏನೂ (ಇಲ್ಲ|ಉಳಿದಿಲ್ಲ|ಹೇಳಿಲ್ಲ|ಮುಗಿದಿಲ್ಲ))[.\s]*$/i.test(line) ? "" : line;
};

/** Checks a note that came from the browser or the model. Returns nothing when it is empty. */
export function toNote(value: unknown): Note | undefined {
  if (!value || typeof value !== "object") return undefined;
  const { done, next } = value as Record<string, unknown>;
  const note = { done: clean(done), next: clean(next) };
  return note.done || note.next ? note : undefined;
}

/** Things the person really finished, from the browser's notes. At most two, so nobody gets a speech. */
export const toWins = (value: unknown): string[] => (Array.isArray(value) ? value : []).slice(0, 2).map(clean).filter(Boolean);

/** The rest of a "Done:" or "Next:" line. Stays on that line, and keeps letters of any language. */
const labelled = (text: string, label: string): string | undefined =>
  new RegExp(`^[^\\p{L}\\n]*${label}[^\\p{L}\\n]*?:[^\\p{L}\\p{N}\\n]*(.*)$`, "imu").exec(text)?.[1];

export const parseNote = (text: string): Note | undefined => toNote({ done: labelled(text, "done"), next: labelled(text, "next") });

/** The writer sometimes calls a suggestion finished, so Prism checks the claim against the call. */
export async function saidDone(call: string, done: string, account: Account): Promise<boolean> {
  const answers = await ask<{ said: { noul: number } }>(
    `${call}\n\nClaim: the person finished this: "${done}"`,
    { said: { type: "noul", instructions: "Did the person themselves say that they already did what the claim says? A suggestion from the companion, or the person only agreeing to it, is not enough." } },
    account,
  );
  return answers.said.noul >= CUTOFF;
}

export async function writeNote(
  task: string,
  lines: Line[],
  chat: (system: string, lines: Line[]) => Promise<string>,
  isDone: (call: string, done: string) => Promise<boolean>,
  style = "plain English",
): Promise<Note | undefined> {
  if (!lines.some((line) => line.role === "user")) return undefined;
  const call = lines.map((line) => `${line.role === "user" ? "Person" : "Companion"}: ${line.content}`).join("\n");
  const said = lines.flatMap((line) => (line.role === "user" ? [`"${line.content}"`] : [])).join("\n");
  const [written, remaining] = await Promise.all([
    chat(writer(style), [{ role: "user", content: `Task: ${task}\n\n${call}` }]),
    chat(left(style), [{ role: "user", content: `Task: ${task}\n\n${said}` }]),
  ]);
  const note = parseNote(written);
  let done = note?.done ?? "";
  if (done && !(await isDone(call, done))) {
    done = clean(await chat(finished(style), [{ role: "user", content: `Task: ${task}\n\n${said}` }]));
    if (done && !(await isDone(call, done))) done = "";
  }
  return toNote({ done, next: clean(remaining) || note?.next });
}
