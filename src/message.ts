// His part: messages. He writes one, the person checks it and sends it themselves. Nothing here is saved or sent to anybody else.
import type { Account } from "./cost.ts";
import type { Task } from "./plan.ts";
import { patient } from "./prepare.ts";
import { ask, chat, translate as ofSarvam } from "./sarvam.ts";

const TRIES = 3;
/** Clear enough to stop trying. */
const GOOD = 0.8;
/** From here, the message may say things the person never said, or mention another task, so it is never shown. */
const DOUBT = 0.4;
const TRUSTED = 0.5;
/** How sure he must be before he offers to write. */
const HIS = 0.7;
export const LONGEST = 1200;

export const toEnglishName = (code: string): string => new Intl.DisplayNames(["en"], { type: "language" }).of(code.replace(/^od/, "or").split("-")[0] ?? "en") ?? "English";

const byMessage = {
  type: "noul",
  instructions:
    "Is this whole task finished once a short written message or email has been sent to a person or company? Asking, telling, thanking, inviting, complaining to or replying to somebody counts. A phone call, a visit, a payment, a form, a report, homework, a chore, exercise or practice does not, and neither does sending an invoice, a file or a photo, because that needs something attached.",
};

/** Below this, a message has nothing to do with it, so the page doesn't offer one. */
const MAYBE = 0.15;

/** Marks the tasks he can write. When it can't tell, everything stays with the person. */
export async function split(tasks: Task[], account: Account): Promise<Task[]> {
  const fits = (about: string): Promise<number> =>
    patient(() => ask<{ his: { noul: number } }>(about, { his: byMessage }, account)).then(({ his }) => his.noul, () => 0);
  const answers = await Promise.all(
    // The name alone is often enough, but "bathroom light" needs its step, "tell the owner".
    tasks.map(async ({ task, steps }) => {
      const alone = await fits(`Task: "${task}"`);
      return alone >= HIS || !steps.length ? alone : Math.max(alone, await fits(`Task: "${task}"\nIts steps: ${steps.join("; ")}`));
    }),
  );
  return tasks.map((one, i) => {
    const sure = answers[i] ?? 0;
    const { line, ...rest } = one;
    // "Tell the plumber" on its own lost why, so his part shows the page's own words, and the message is written from them.
    if (sure >= HIS) return { ...rest, ...(line && { steps: [line] }), his: true };
    return sure >= MAYBE ? { ...rest, maybe: true } : rest;
  });
}

const rules = (name: string, missing: boolean, enough: boolean): string => `You write a short message for somebody to send. They tell you what it is about.
Write only the message, in ${name}${name === "English" ? "" : ", in its own script, the way people really write to each other, with common English words where people use them"}.
You are writing as them, to the person or company the task names. So say "I" for them and talk to the other person directly.
1 to 4 short sentences. Polite, plain and friendly. A simple greeting, then straight to the point, without "I am writing to let you know". Keep every detail they gave about this task, such as the day it happened. If something is broken or wrong and they did not say what they want, ask politely whether it can be looked into. If it is only news or thanks, ask for nothing.
Never use a word that shows whether the writer or the other person is a man or a woman, such as "sir".
Use only what they said. Never add a reason, date, time, place, amount, feeling or problem they did not mention, and never promise anything for them.
${missing ? `They did not say what exactly they want or what is wrong. So you don't know it either. Name only the subject, put ___ where the rest belongs, once, and never guess what it is. Two short sentences at most, such as "Hi, it's about my order: ___."` : enough ? "They have said enough, so write it ready to send, with no blanks. Write ___ only if it makes no sense without one detail that only they know." : "If one detail only they know is needed, write ___ in that place."}
What they said may include other tasks. Those are not for this person: never mention them.
No subject line, no signature, no name for them, no brackets, no emoji, no quotation marks around it, no explanation.`;

const invented = {
  type: "noul",
  instructions:
    "Compare the message with the task and what they said. Does the message add any room, place, day, time, number, name, reason or problem that is not written there? A greeting, a polite question and a blank written ___ are fine.",
};
const onTask = { type: "noul", instructions: "Is this sentence about the task, or something the other person needs to know for it? A sentence about a different chore is not." };
/** "Tell the owner" says who, but not what about. The model fills that gap with a made-up fence or claim, so it isn't asked to write. */
const onlyWho = {
  type: "noul",
  instructions:
    'Do these words say only who the message goes to, with nothing at all about its subject? "Tell the owner" and "email the school" say only who. "Thank Asha for the cake" and "ask Dev about the keys" say more.',
};
/** Asked too, because the subject may be in what they said and not in the task. */
const noIdea = { type: "noul", instructions: "After reading this, would you still have no idea at all what the message is about?" };
/** Nobody but the person knows what they were asked, so the model answered with nonsense. */
const replying = {
  type: "noul",
  instructions: "Is this about answering a message or email somebody else sent, without saying what the person wants to answer?",
};
/** The greeting left for them to finish. */
const START: Record<string, string> = { en: "Hello, ___", hi: "नमस्ते, ___", bn: "নমস্কার, ___", gu: "નમસ્તે, ___", kn: "ನಮಸ್ಕಾರ, ___", ml: "നമസ്കാരം, ___", mr: "नमस्कार, ___", od: "ନମସ୍କାର, ___", pa: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ, ___", ta: "வணக்கம், ___", te: "నమస్కారం, ___" };

/** Asked only when they gave no details, because then any detail is made up. */
const guessed = {
  type: "noul",
  instructions:
    "The person gave only a subject and no details. Does the message say what is wrong, what happened, when, where, or what they want, instead of leaving that to the blank written ___? A greeting, naming the subject itself and a polite closing question are fine.",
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

/** Drops the sentences about other tasks, so they can't end up in the message. */
async function onlyAbout(task: string, said: string, account: Account): Promise<string> {
  const sentences = said.match(/[^.!?।]+[.!?।]*/gu) ?? [];
  if (sentences.length < 2) return said;
  const kept = await Promise.all(
    sentences.slice(0, 12).map((one) =>
      patient(() => ask<{ onTask: { noul: number } }>(`Task: ${task}\nEverything they said: "${said}"\n\nSentence: "${one.trim()}"`, { onTask }, account)).then((answer) => answer.onTask.noul >= 0.35, () => true),
    ),
  );
  return sentences.filter((_, i) => kept[i] ?? true).join("").trim() || said;
}

/** Writes in the person's own language, so they can check every word. */
export async function writeMessage(task: string, said: string, others: string[], code: string, account: Account): Promise<string | undefined> {
  const theirs = others.length ? await onlyAbout(task, said, account) : said;
  const about = `Task: ${task}${theirs ? `\nWhat they said: "${theirs}"` : ""}`;
  const leaveOut = others.length ? `\nOther tasks: ${others.join("; ")}. Leave these out, with everything they said about them.` : "";
  const known = await patient(() => ask<Record<"unsaid" | "onlyWho" | "noIdea" | "replying", { noul: number }>>(about, { unsaid, onlyWho, noIdea, replying }, account));
  const start = START[code.split("-")[0] ?? "en"] ?? START.en;
  if (known.onlyWho.noul >= 0.75 && known.noIdea.noul >= 0.09) return start;
  if (known.replying.noul >= 0.7) return start;
  const missing = known.unsaid.noul >= 0.5;
  /** From a few words alone, a blank is better than a guess. */
  const enough = !missing && theirs !== "";
  let again = theirs ? "" : "\nThey said nothing else. You don't know the room, the day, the cause or anything more, so don't mention any.";
  let best: { text: string; score: number } | undefined;
  for (let attempt = 0; attempt < TRIES && (best?.score ?? 0) < GOOD; attempt++) {
    const text = tidy(await patient(() => chat(rules(toEnglishName(code), missing, enough), [{ role: "user", content: about + leaveOut + again }], account, 400)));
    if (!text) continue;
    const answers = await patient(() => ask<Record<"invented" | "guessed" | "vague" | "strays", { noul: number }>>(`${about}${leaveOut}\n\nMessage:\n${text}`, { invented, guessed, vague, strays }, account));
    if (missing && !text.includes("___")) continue;
    if (missing && answers.guessed.noul >= TRUSTED) continue;
    if (answers.invented.noul >= DOUBT) again = `\nYour last try added something they never said. Use only their words: ${text}`;
    if (answers.strays.noul >= DOUBT) again = `\nYour last try also mentioned something from another task. Leave that out: ${text}`;
    // A vague message can still be fixed by the person. One that makes things up is never shown.
    if (Math.max(answers.invented.noul, answers.strays.noul) >= DOUBT) continue;
    const blank = enough && text.includes("___");
    if (blank) again = `\nYour last try left a blank, but they have said enough. Write it without ___: ${text}`;
    const score = 1 - answers.vague.noul - (blank ? 0.5 : 0);
    if (!best || score > best.score) best = { text, score };
  }
  return best?.text ?? start;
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
