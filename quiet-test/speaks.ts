// Usage: node --env-file=.env quiet-test/speaks.ts <language code>
// What he says in one language, and whether Saaras hears his name. Read the output: passing is not enough.
import type { Language } from "../src/language.ts";
import { patient } from "../src/prepare.ts";
import { chat, listen, speak } from "../src/sarvam.ts";

const code = process.argv[2] ?? "hi";
const file = code === "en" || code === "kn" ? "../src/language.ts" : `../src/languages/${code}.ts`;
const loaded = (await import(file)) as { languages?: Record<string, Language> } & Record<string, Language>;
const language = (loaded.languages ?? loaded)[code]!;
const account = { key: process.env.SARVAM_API_KEY ?? "" };
const script = { en: "Latin", hi: "Devanagari", mr: "Devanagari", bn: "Bengali", gu: "Gujarati", kn: "Kannada", ml: "Malayalam", od: "Oriya", pa: "Gurmukhi", ta: "Tamil", te: "Telugu" }[code]!;
const native = (text: string) => {
  const letters = text.match(/\p{L}/gu) ?? [];
  return letters.filter((letter) => new RegExp(`\\p{Script=${script}}`, "u").test(letter)).length / Math.max(letters.length, 1);
};
let bad = 0;
const show = (what: string, text: string, most = 30) => {
  const ok = native(text) > 0.8 && text.split(/\s+/).length <= most;
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "MISS"} ${what}: ${text}`);
};

const [task, stuck, first, win, done, next] = language.sample;
const situation = { task, minutes: 6 };
const ask = async (content: string, more = {}) => language.tidy(await patient(() => chat(language.brief({ ...situation, ...more }), [{ role: "user", content }], account)));
show("start", await ask(language.opening(task, false)));
show("start, with a step", await ask(language.opening(task, false, first)));
show("start, with a win", await ask(language.opening(task, false) + language.remind(win)));
show("back again", await ask(language.opening(task, true), { note: { done, next } }));
show("stuck", await ask(stuck));
for (const kind of ["steps", "message", "outline", "hands"] as const) show(`prepare ${kind}`, await patient(() => chat(language.prepare[kind], [{ role: "user", content: task }], account, 400)), 90);
for (const line of [language.areWeDone, language.checkIn, language.checkAgain, language.hardMoment, language.oneStep, language.comeBack, language.goodbye, language.stopHere, language.timeUp, language.promise(8, 12, "less"), language.promise(8, 5, "more"), language.promise(20, 20, "less"), ...language.ring.steps, language.ring.calling]) show("fixed line", line);

/** Says it with his own voice and listens to it with Saaras. */
async function hears(text: string): Promise<string> {
  const sound = await patient(() => speak(text, language, account, "linear16"));
  return new Promise((resolve) => {
    const ears = listen({ onPartial: () => {}, onFinal: (heard) => (resolve(heard), ears.close()), onClosed: () => resolve("") }, language.hears ?? language.code, account);
    const all = Buffer.concat([sound, Buffer.alloc(16 * 3200)]);
    let at = 0;
    const timer = setInterval(() => {
      if (at >= all.length) return void clearInterval(timer);
      ears.hear(all.subarray(at, at + 3200));
      at += 3200;
    }, 100);
    setTimeout(() => (clearInterval(timer), resolve(""), ears.close()), 15_000);
  });
}
for (const text of language.callsHim) {
  const heard = await hears(text);
  const ok = language.name.test(heard) || language.calling.test(heard.trim());
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "MISS"} said "${text}", heard "${heard}"`);
}
console.log(bad ? `${bad} to look at` : "ALL GOOD");
process.exit(bad ? 1 : 0);
