import assert from "node:assert/strict";
import { test } from "node:test";
import { Call, isEcho, type ToBrowser } from "../src/call.ts";
import { languages, toLanguage } from "../src/language.ts";
import type { About } from "../src/habits.ts";

const { en, kn } = languages;

async function hears(text: string, about: About = "other") {
  const sent: ToBrowser[] = [];
  const call = new Call(
    "clean my desk",
    {
      decide: async () => ({ choice: "quiet", probabilities: { quiet: 1, speak: 0, finish: 0 } }),
      stopsEarly: async () => false,
      repeats: async () => false,
      confirmsDone: async () => true,
      chat: async () => "ಕಪ್ ತೆಗೆಯಿರಿ.",
      speak: async () => Buffer.from("sound"),
      writeNote: async () => undefined,
      when: async () => undefined,
      book: async () => undefined,
      whatAbout: async () => ({ about, switched: false }),
      nameTask: async () => "",
      watch: async () => "fine",
      tookOffer: async () => false,
    },
    { send: (m) => sent.push(m), audio: () => {} },
    { language: kn },
  );
  await call.heard(text);
  call.drop();
  return sent.flatMap((m) => (m.type === "say" ? [m.text] : []));
}

test("uses English unless Kannada is asked for", () => {
  assert.equal(toLanguage("kn"), kn);
  for (const odd of [undefined, "xx", { kn: 1 }]) assert.equal(toLanguage(odd), en);
});

test("answers to its name and to hello in Kannada", async () => {
  for (const text of ["ಜಾಂಬವಂತ, ಒಂದು ಮಾತು", "ಜಾಂಬವ?", "ಹಲೋ", "ಹಲೋ, ಇದ್ದೀಯಾ?", "hello"]) assert.equal((await hears(text)).length, 1, text);
});

test("does not mistake parts of Kannada words for its name", async () => {
  for (const text of ["ಅವರು ನಾಳೆ ಬರ್ತಾರೆ", "ದಶಾವತಾರ ಸಿನಿಮಾ", "ಹಲೋ ಅಮ್ಮ, ಆಮೇಲೆ ಮಾಡ್ತೀನಿ"]) assert.deepEqual(await hears(text), [], text);
});

test("answers feedback even when it would have stayed quiet", async () => {
  assert.deepEqual(await hears("ನನ್ನನ್ನ ಜಾಸ್ತಿ ಚೆಕ್ ಮಾಡ್ಬೇಡ", "less"), [kn.promise(8, 12, "less")]);
});

test("recognises its own Kannada voice as an echo", () => {
  assert.equal(isEcho("ಕಪ್ ತೆಗೆಯಿರಿ", "ಮೊದಲು ಕಪ್ ತೆಗೆಯಿರಿ."), true);
  assert.equal(isEcho("ಕೆಪ್ಪ ತಂಗಿ", "ಮೊದಲು ಕಪ್ ತೆಗೆಯಿರಿ."), false);
});

test("asks for replies in the chosen language", () => {
  assert.match(kn.brief({ task: "x", minutes: 1 }), /ಕನ್ನಡ/);
  assert.match(en.brief({ task: "x", minutes: 1 }), /plain English/);
});

test("drops words that assume who the person is", () => {
  assert.equal(kn.tidy("ಐದೇ ನಿಮಿಷ ಆಯ್ತು ಕಣಪ್ಪ. ಶುರು ಮಾಡು ಕಣೋ!"), "ಐದೇ ನಿಮಿಷ ಆಯ್ತು. ಶುರು ಮಾಡು!");
  assert.equal(kn.tidy("ಅದು ಕಣ್ಣಿಗೆ ಕಾಣಲ್ಲ"), "ಅದು ಕಣ್ಣಿಗೆ ಕಾಣಲ್ಲ");
});

test("tells the Kannada companion where the person stopped and what helps", () => {
  const brief = kn.brief({ task: "x", minutes: 5, note: { done: "ಡ್ರಾಯರ್", next: "ಕೇಬಲ್" }, helps: "talk" });
  for (const part of ["ಡ್ರಾಯರ್", "ಕೇಬಲ್", "5 ನಿಮಿಷ", "ಪ್ರಶ್ನೆ"]) assert.ok(brief.includes(part), part);
});

test("follows the person to a new task", async () => {
  const sent: ToBrowser[] = [];
  const asked: string[] = [];
  const noted: string[] = [];
  let switched = true;
  const call = new Call(
    "clean my desk",
    {
      decide: async () => ({ choice: "speak", probabilities: { quiet: 0, speak: 1, finish: 0 } }),
      stopsEarly: async () => false,
      repeats: async () => false,
      confirmsDone: async () => true,
      chat: async (system, lines) => (asked.push(system + JSON.stringify(lines)), "Crack one egg."),
      speak: async () => Buffer.from("sound"),
      writeNote: async (task) => (noted.push(task), undefined),
      when: async () => undefined,
      book: async () => undefined,
      whatAbout: async () => ({ about: "other", switched }),
      nameTask: async () => "make breakfast",
      watch: async () => "fine",
      tookOffer: async () => false,
    },
    { send: (m) => sent.push(m), audio: () => {} },
    { note: { done: "the drawer", next: "the cables" } },
  );
  await call.begin();
  await call.heard("I'm making breakfast now, what next?");
  switched = false;
  await call.heard("and after that?");
  await call.end();
  assert.deepEqual(sent.filter((m) => m.type === "task"), [{ type: "task", task: "make breakfast" }]);
  for (const request of asked.slice(1)) assert.doesNotMatch(request, /desk|drawer|cables/);
  assert.deepEqual(noted, ["make breakfast"]);
});
