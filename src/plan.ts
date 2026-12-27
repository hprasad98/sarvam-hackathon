// Turns a voice note, or the words on a page, into a short list of tasks. Nothing here is saved, and nothing starts before the person approves.

export interface Task {
  task: string;
  steps: string[];
  /** Only from a page, and only when printed on it. */
  by?: string;
  amount?: string;
  /** Only from a page: the words on it that give the job. */
  line?: string;
  /** A message he can write for them. */
  his?: boolean;
  /** Not clearly a message, but the person may want one. */
  maybe?: boolean;
}

const MOST_TASKS = 6;
const MOST_STEPS = 5;

/** Sent to Sarvam Dictate with the recording. */
/** `code` is like "kn-IN". Naming the language keeps the steps from slipping into English. */
export function rules(code: string): string {
  const name = new Intl.DisplayNames(["en"], { type: "language" }).of(code.split("-")[0] ?? "en") ?? "English";
  return `Return only JSON: {"tasks":[{"task":"...","parts":["..."],"steps":["..."]}]}.
List what the speaker still needs to do, in the order they said it, at most 6 tasks. Leave out things already done or that somebody else will do. If there is nothing to do, return {"tasks":[]}.
First group. A project, event, course or goal is one task, and everything they said they must do for it belongs in its "parts", even when said separately or after "and also". A thing that belongs to nothing else is its own task. Never list the same thing twice.
"task": a short, clear name in their own words, 2 to 7 words.
"parts": the pieces of that task they said themselves, each an action, clear on its own. A detail such as "about my card" is not a part. Empty when they named none. What they want done to one thing is the task itself, not a part.
"steps": only when "parts" is empty. If the list has only one task, always give 3 to 5 small steps in order that finish it. If it has several tasks, give each exactly one step. The first step is a small physical start, doable in two minutes, that makes sense for that task: pick up the first thing, take out what is needed, open the file or app it needs, or clear one small area. A step must not say the task again in other words.
Never add tasks they did not say, and never invent names, amounts, dates or details.
Example. "I have the science fair, and I also have to finish the poster, and buy milk" -> {"tasks":[{"task":"science fair","parts":["finish the poster"],"steps":[]},{"task":"buy milk","parts":[],"steps":["take a shopping bag"]}]}
Example. "I have to paint the fence" -> {"tasks":[{"task":"paint the fence","parts":[],"steps":["take out the brush and paint","wipe the fence clean","paint one panel","paint the rest"]}]}
Something that is piling up, dirty, broken or waiting is its own task, even when they only complain about it. Never put it under another task.
Example. "I must tell the watchman the gate is stuck, and the laundry is a mountain" -> {"tasks":[{"task":"tell the watchman the gate is stuck","parts":[],"steps":["open your messages"]},{"task":"do the laundry","parts":[],"steps":["pick up one shirt"]}]}
Example. "that cupboard needs sorting, I keep putting it off" -> {"tasks":[{"task":"sort the cupboard","parts":[],"steps":["open the cupboard","take out one item","sort one shelf"]}]}
The examples are in English only to show the form. The speaker speaks ${name}. Write every task, part and step in ${name}, in its own script${name === "English" ? "" : ", never in English"}.`;
}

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

/** The same letters and digits in the same order, so "₹1,850" matches "Rs 1,850" by its number. */
const plain = (text: string): string => ` ${(text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).join(" ")} `;

/** A strict check of the model's answer. Anything odd is left out. With a `page`, so are finished jobs, other people's, and anything that isn't on it. */
export function toTasks(value: unknown, page?: string): Task[] {
  const printed = (text: string): boolean => page !== undefined && plain(text).trim() !== "" && plain(page).includes(plain(text));
  const tasks: Task[] = [];
  const seen = new Set<string>();
  /** Tasks whose steps are the person's own words. Those are never shortened. */
  const own = new Set<Task>();
  for (const item of list(parse(value), "tasks")) {
    const raw = (item ?? {}) as { task?: unknown; line?: unknown; mine?: unknown; done?: unknown; by?: unknown; amount?: unknown; step?: unknown };
    if (page !== undefined && (raw.mine !== true || raw.done === true || !printed(tidy(raw.line, 400)))) continue;
    const task = tidy(raw.task, 120);
    const name = words(task);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const steps: string[] = [];
    const taken = new Set<string>();
    const parts = list(item, "parts");
    for (const one of parts.length ? parts : page === undefined ? list(item, "steps") : [raw.step]) {
      const step = tidy(one, 140);
      const said = words(step);
      // "Call the bank about my card" only says "call the bank" again.
      // A step in English under a task in another script would only confuse.
      const strange = !parts.length && /[^\p{Script=Latin}\P{L}]/u.test(task) && !/[^\p{Script=Latin}\P{L}]/u.test(step);
      if (!said || strange || taken.has(said) || `${said} `.startsWith(`${name} `)) continue;
      taken.add(said);
      steps.push(step);
    }
    const kept: Task = { task, steps: steps.slice(0, MOST_STEPS) };
    const by = tidy(raw.by, 60);
    const amount = tidy(raw.amount, 40);
    if (page !== undefined) kept.line = tidy(raw.line, 200).replace(/^(?:\p{N}+[.)]|[-•*])\s*/u, "");
    if (printed(by)) kept.by = by;
    if (/\p{N}/u.test(amount) && printed(amount)) kept.amount = amount;
    if (parts.length) own.add(kept);
    tasks.push(kept);
    if (tasks.length === MOST_TASKS) break;
  }
  // With several tasks, one first step each keeps the list short enough to check.
  return tasks.length > 1 ? tasks.map((one) => (own.has(one) ? one : { ...one, steps: one.steps.slice(0, 1) })) : tasks;
}
