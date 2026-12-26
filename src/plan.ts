// Turns a voice note into a short list of tasks. Nothing here is saved, and nothing starts before the person approves.

export interface Task {
  task: string;
  steps: string[];
}

const MOST_TASKS = 6;
const MOST_STEPS = 5;

/** Sent to Sarvam Dictate with the recording. */
export const RULES = `Return only JSON: {"tasks":[{"task":"...","steps":["..."]}]}. List every separate thing the speaker says they need to do, in the order they said it, at most 6. "task" is a short name in their own words, 2 to 7 words. "steps": if they named one task only, split it into 2 to 5 small steps in order. If they named several tasks, give each exactly one step. The first step of every task is a small physical start, doable in two minutes, that makes sense for that task: pick up the first thing, take out what is needed, open the file or app it needs, or clear one small area. A step must not say the task again in other words. A step must be an ordinary part of that task. Never add tasks they did not say, and never invent names, amounts, dates or details. Leave out things already done or that somebody else will do. Write tasks and steps in the language the speaker used, in its own script. If there is nothing to do, return {"tasks":[]}.`;

const tidy = (text: unknown, most: number): string =>
  typeof text === "string" ? [...text.replace(/[\p{Cc}\s]+/gu, " ").trim()].slice(0, most).join("").trim() : "";

/** The words that matter, so "Clean my desk." and "clean the desk" read the same. */
const words = (text: string): string =>
  (text.toLowerCase().match(/[\p{L}\p{M}\p{N}']+/gu) ?? []).filter((word) => !["a", "an", "the", "my"].includes(word)).join(" ");

function parse(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    return undefined;
  }
}

const list = (value: unknown, name: string): unknown[] => {
  const found = value && typeof value === "object" ? (value as Record<string, unknown>)[name] : undefined;
  return Array.isArray(found) ? found : [];
};

/** A strict check of the model's answer. Anything odd is left out. */
export function toTasks(value: unknown): Task[] {
  const tasks: Task[] = [];
  const seen = new Set<string>();
  for (const item of list(parse(value), "tasks")) {
    const task = tidy((item as { task?: unknown } | null)?.task, 120);
    const name = words(task);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const steps: string[] = [];
    const taken = new Set<string>();
    for (const one of list(item, "steps")) {
      const step = tidy(one, 140);
      const said = words(step);
      // "Call the bank about my card" only says "call the bank" again.
      if (!said || taken.has(said) || `${said} `.startsWith(`${name} `)) continue;
      taken.add(said);
      steps.push(step);
    }
    tasks.push({ task, steps: steps.slice(0, MOST_STEPS) });
    if (tasks.length === MOST_TASKS) break;
  }
  // With several tasks, one first step each keeps the list short enough to check.
  return tasks.length > 1 ? tasks.map(({ task, steps }) => ({ task, steps: steps.slice(0, 1) })) : tasks;
}
