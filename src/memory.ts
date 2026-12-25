// The short note that lets the next call pick up where this one stopped. The browser stores it, not the server.
import { CUTOFF } from "./decide.ts";
import { ask, type Line } from "./sarvam.ts";

export interface Note {
  /** What the person said they finished. */
  done: string;
  /** Where they stopped, or what is left. */
  next: string;
}

const MAX = 160;

const INSTRUCTIONS = `You write a short note after a call, so the next call can pick up where the person stopped.
Answer with exactly two lines and nothing else:
Done: what the person said they finished
Next: what the person said is left. Only if they did not say, the last step they had not finished
Each line is under 12 words, in plain English, without "I" or "they".
Leave out muttering, talk with other people, names and private details.
If there is nothing to write on a line, write "nothing" on it.
"okay", "sure" or "fine" only means they heard the suggestion. It never means the step is finished.
Example. Companion: Sweep the floor. Person: okay. -> Done: nothing. Next: sweep the floor
Example. Companion: Sweep the floor. Person: I did that. -> Done: swept the floor. Next: nothing`;

const clean = (text: unknown): string => {
  const line = typeof text === "string" ? text.replace(/\s+/g, " ").trim().slice(0, MAX) : "";
  return /^(nothing|none|n\/a)\b[.\s]*$/i.test(line) ? "" : line;
};

/** Checks a note that came from the browser or the model. Returns nothing when it is empty. */
export function toNote(value: unknown): Note | undefined {
  if (!value || typeof value !== "object") return undefined;
  const { done, next } = value as Record<string, unknown>;
  const note = { done: clean(done), next: clean(next) };
  return note.done || note.next ? note : undefined;
}

export const parseNote = (text: string): Note | undefined =>
  toNote({ done: /^\W*done\W*:\W*(.*)$/im.exec(text)?.[1], next: /^\W*next\W*:\W*(.*)$/im.exec(text)?.[1] });

/** The writer sometimes calls a suggestion finished, so Prism checks the claim against the call. */
export async function saidDone(call: string, done: string, key: string): Promise<boolean> {
  const answers = await ask<{ said: { noul: number } }>(
    `${call}\n\nClaim: the person finished this: "${done}"`,
    { said: { type: "noul", instructions: "Did the person themselves say that they already did what the claim says? A suggestion from the companion, or the person only agreeing to it, is not enough." } },
    key,
  );
  return answers.said.noul >= CUTOFF;
}

export async function writeNote(
  task: string,
  lines: Line[],
  chat: (system: string, lines: Line[]) => Promise<string>,
  isDone: (call: string, done: string) => Promise<boolean>,
): Promise<Note | undefined> {
  if (!lines.some((line) => line.role === "user")) return undefined;
  const call = lines.map((line) => `${line.role === "user" ? "Person" : "Companion"}: ${line.content}`).join("\n");
  const note = parseNote(await chat(INSTRUCTIONS, [{ role: "user", content: `Task: ${task}\n\n${call}` }]));
  if (!note?.done || (await isDone(call, note.done))) return note;
  return toNote({ next: note.next });
}
