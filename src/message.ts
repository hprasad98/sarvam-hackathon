// His part: messages. He writes one, the person checks it and sends it themselves. Nothing here is saved or sent to anybody else.
import type { Account } from "./cost.ts";
import type { Task } from "./plan.ts";
import { patient } from "./prepare.ts";
import { ask, chat, translate as ofSarvam } from "./sarvam.ts";

const TRIES = 3;
/** Clear enough to stop trying. */
const GOOD = 0.8;
/** Below this, Prism thinks the message says things the person never said, so it is never shown. */
const TRUSTED = 0.5;
/** How sure he must be before he offers to write. */
const HIS = 0.7;
export const LONGEST = 1200;

export const toEnglishName = (code: string): string => new Intl.DisplayNames(["en"], { type: "language" }).of(code.replace(/^od/, "or").split("-")[0] ?? "en") ?? "English";

const byMessage = {
  type: "noul",
  instructions:
    "Is this whole task finished once a short written message or email has been sent to a person or company? Asking, telling, thanking, inviting, complaining to or replying to somebody counts. A phone call, a visit, a payment, a form, a report, homework, a chore, exercise or practice does not.",
};

/** Marks the tasks he can write. When it can't tell, everything stays with the person. */
export async function split(tasks: Task[], account: Account): Promise<Task[]> {
  const answers = await Promise.all(
    tasks.map(({ task }) => patient(() => ask<{ his: { noul: number } }>(`Task: "${task}"`, { his: byMessage }, account)).then(({ his }) => his.noul >= HIS, () => false)),
  );
  return tasks.map((one, i) => (answers[i] ? { ...one, his: true } : one));
}

const rules = (name: string, missing: boolean): string => `You write a short message for somebody to send. They tell you what it is about.
Write only the message, in ${name}${name === "English" ? "" : ", in its own script, the way people really write to each other, with common English words where people use them"}.
You are writing as them, to the person or company the task names. So say "I" for them and talk to the other person directly.
1 to 4 short sentences. Polite, plain and friendly. A simple greeting, then straight to the point: "The tap is leaking", not "I wanted to tell you that the tap is leaking". Keep every detail they gave about this task, such as the day it happened. If something is broken or wrong and they did not say what they want, ask politely whether it can be looked into. If it is only news or thanks, ask for nothing.
Never use a word that shows whether the writer or the other person is a man or a woman, such as "sir".
Use only what they said. Never add a reason, date, time, place, amount, feeling or problem they did not mention, and never promise anything for them.
${missing ? `They did not say what exactly they want or what is wrong. Put ___ in that place, once, for them to fill in, such as "It's about my order: ___."` : "If one detail only they know is needed, write ___ in that place."}
What they said may include other tasks. Those are not for this person: never mention them.
No subject line, no signature, no name for them, no brackets, no emoji, no quotation marks around it, no explanation.`;

const invented = {
  type: "noul",
  instructions:
    "Does the message state something specific that the person never said, such as a reason, a problem, a date, a time, an amount, a name or a promise? A greeting, a thank you, a polite question and a blank written ___ are fine.",
};
const unsaid = {
  type: "noul",
  instructions:
    "Somebody has to write a message about this. Is the point of it still missing: do they name only a subject, such as an order, an account or a meeting, without saying what they want, ask or tell about it, or what is wrong with it? Thanking, inviting and asking for a named thing are already a point.",
};
const vague = {
  type: "noul",
  instructions: "Would the other person, who knows nothing about this yet, have to ask what the message is about or what is wrong? A blank written ___ will be filled in before it is sent, so whatever it stands for is not missing.",
};
const strays = { type: "noul", instructions: "Does the message mention any chore, errand or problem that has nothing to do with this one task?" };

const tidy = (text: string): string => text.replace(/\*+|`+/g, "").replace(/_{2,}|\[[^\]]*\]/g, "___").replace(/^["“]|["”]$/g, "").trim().slice(0, LONGEST);

export interface Asked {
  task: string;
  said: string;
  others: string[];
}
const cut = (value: unknown, most: number): string => (typeof value === "string" ? value.trim().slice(0, most) : "");

/** What the browser asked to have written. */
export function toAsked(value: unknown): Asked | undefined {
  const { task, said, others } = (value ?? {}) as Record<string, unknown>;
  const name = cut(task, 200);
  return name ? { task: name, said: cut(said, 2000), others: (Array.isArray(others) ? others : []).slice(0, 6).map((one) => cut(one, 120)).filter(Boolean) } : undefined;
}

/** Writes in the person's own language, so they can check every word. */
export async function writeMessage(task: string, said: string, others: string[], code: string, account: Account): Promise<string | undefined> {
  const about = `Task: ${task}${said ? `\nWhat they said: "${said}"` : ""}`;
  const leaveOut = others.length ? `\nOther tasks, to leave out: ${others.join("; ")}` : "";
  const missing = (await patient(() => ask<{ unsaid: { noul: number } }>(about, { unsaid }, account))).unsaid.noul >= 0.5;
  let best: { text: string; score: number } | undefined;
  for (let attempt = 0; attempt < TRIES && (best?.score ?? 0) < GOOD; attempt++) {
    const text = tidy(await patient(() => chat(rules(toEnglishName(code), missing), [{ role: "user", content: about + leaveOut }], account, 400)));
    if (!text) continue;
    const answers = await patient(() => ask<Record<"invented" | "vague" | "strays", { noul: number }>>(`${about}${leaveOut}\n\nMessage:\n${text}`, { invented, vague, strays }, account));
    if (missing && !text.includes("___")) continue;
    // A vague message can still be fixed by the person. One that makes things up is never shown.
    if (Math.min(1 - answers.invented.noul, 1 - answers.strays.noul) < TRUSTED) continue;
    const score = 1 - answers.vague.noul;
    if (!best || score > best.score) best = { text, score };
  }
  return best?.text;
}

const kept = {
  type: "noul",
  instructions:
    "Message B is a translation of message A into another language. Does B keep every fact of A: the same thing or person it is about, the same problem, day, time, number and request? A more polite or more formal wording is fine. Naming a different or vaguer thing is not.",
};

/**
 * Puts a checked message in the other person's language. `back` is what it really says, in the person's own language.
 * Prism notices a changed day, number or meaning, but not every changed word, such as a tank instead of a tap. So the person checks too.
 */
export async function translate(text: string, from: string, to: string, account: Account): Promise<{ text: string; back: string } | undefined> {
  const theirs = await patient(() => ofSarvam(text, from, to, account));
  const [{ same }, back] = await Promise.all([
    patient(() => ask<{ same: { noul: number } }>(`Message A: ${text}\n\nMessage B: ${theirs}`, { same: kept }, account)),
    patient(() => ofSarvam(theirs, to, from, account)),
  ]);
  return same.noul >= TRUSTED ? { text: theirs, back } : undefined;
}
