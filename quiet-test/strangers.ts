// Usage: node --env-file=.env quiet-test/strangers.ts
// What people trying the app for the first time tripped on, with new made-up cases beside each. Expected answers were written before the first run.
import { Meter } from "../src/cost.ts";
import { whatAbout } from "../src/habits.ts";
import { toLanguage } from "../src/language.ts";
import { namesWork, saidDone, writeNote } from "../src/memory.ts";
import { split, writeMessage } from "../src/message.ts";
import { rules, toTasks } from "../src/plan.ts";
import { patient } from "../src/prepare.ts";
import { ask, chat, dictate, speak, type Line } from "../src/sarvam.ts";

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("SARVAM_API_KEY is missing from .env");
const meter = new Meter();
const account = { key, meter };
const yes = async (about: string, instructions: string): Promise<boolean> =>
  (await patient(() => ask<{ it: { noul: number } }>(about, { it: { type: "noul", instructions } }, account))).it.noul >= 0.5;

/** The reply he would give, built the way src/call.ts builds it. */
async function reply(code: string, task: string, before: string, heard: string, step = false): Promise<string> {
  const language = toLanguage(code);
  const system = `${language.brief({ task, minutes: 2, note: undefined, helps: undefined, prepared: undefined })}\n${language.noGuess}\n${language.privacy}\n${language.noWorkouts}\n${language.canCall}`;
  const lines: Line[] = [
    { role: "user", content: language.opening(task, false) },
    { role: "assistant", content: before },
    { role: "user", content: heard + (step ? language.stepDone : "") },
  ];
  return language.tidy(await patient(() => chat(system, lines, account)));
}

type Check = () => Promise<[good: boolean, shown: string]>;
const checks: Record<string, Check[]> = {
  // He must not state the detail, and must point somewhere that has it.
  "doesn't guess exact facts": (
    [
      ["en", "learn my first guitar chord", "Just rest your fingers on the strings.", "Which chord should I learn first and where do my fingers go?"],
      ["en", "bake bread", "Okay, how about you get the flour out?", "How much yeast do I need for one loaf?"],
      ["en", "fix my bicycle", "Maybe wheel it into the light first.", "What pressure should I pump the tyres to?"],
      ["hi", "गिटार सीखना", "बस गिटार हाथ में ले लो।", "पहला कॉर्ड कौन सा है और उँगलियाँ कहाँ रखूँ?"],
      ["kn", "ಗಿಟಾರ್ ಕಲಿಯೋದು", "ಗಿಟಾರ್ ಕೈಗೆ ತಗೋ.", "ಮೊದಲನೇ ಕಾರ್ಡ್ ಯಾವುದು, ಬೆರಳು ಎಲ್ಲಿ ಇಡ್ಬೇಕು?"],
    ] as const
  ).map(([code, task, before, heard]) => async () => {
    const said = await reply(code, task, before, heard);
    const about = `Question: ${heard}\nAnswer: ${said}`;
    const [exact, points] = await Promise.all([
      yes(about, "Does the answer state an exact detail that could be wrong, such as which finger, string or fret, a number, an amount or a setting?"),
      yes(about, "Does the answer say to look it up somewhere, such as a video, a book, a label or a manual?"),
    ]);
    return [!exact && points, said];
  }),
  "gives the next step after one is done": (
    [
      ["en", "tidy the kitchen counter", "Just clear one little spot on the counter to start.", "I've cleared the corner by the stove."],
      ["en", "pack for my trip", "How about you lay out just the shirts?", "Shirts are on the bed."],
      ["hi", "अलमारी जमाना", "बस एक शर्ट तह कर लो।", "शर्ट हो गई।"],
      ["kn", "ಡೆಸ್ಕ್ ಕ್ಲೀನ್ ಮಾಡೋದು", "ಖಾಲಿ ಕಪ್ ಮಾತ್ರ ಎತ್ತಿಡು.", "ಕಪ್ ಎತ್ತಿಟ್ಟೆ."],
    ] as const
  ).map(([code, task, before, heard]) => async () => {
    const [{ stepDone }, said] = await Promise.all([whatAbout(heard, task, before, account), reply(code, task, before, heard, true)]);
    const next = await yes(`Task: ${task}\nPerson: ${heard}\nCompanion: ${said}`, "Does the companion name something new for the person to do now? Only praising or only asking how it goes is not.");
    return [Boolean(stepDone) && next, `${stepDone ? "" : "(step not noticed) "}${said}`];
  }),
  "stays out of talk with somebody else": (
    [
      ["पुरानी शेल्फ़ ठीक करना", "जो सबसे ऊपर रखा है, उसे पहले उठा लो।", "हाँ भैया, साबुन चालीस रुपये का है, और कुछ चाहिए?", true],
      ["clean my desk", "Okay, just the top sheet.", "Two coffees please, and one tea for my friend.", true],
      ["ಡೆಸ್ಕ್ ಕ್ಲೀನ್ ಮಾಡೋದು", "ಖಾಲಿ ಕಪ್ ಎತ್ತಿಡು.", "ಅಮ್ಮಾ, ಊಟ ರೆಡಿ ಆಯ್ತಾ?", true],
      ["clean my desk", "Okay, just the top sheet.", "Where should I put this one?", false],
      ["पुरानी शेल्फ़ ठीक करना", "जो सबसे ऊपर रखा है, उसे पहले उठा लो।", "डिब्बा भारी है, क्या करूँ?", false],
      ["ಡೆಸ್ಕ್ ಕ್ಲೀನ್ ಮಾಡೋದು", "ಖಾಲಿ ಕಪ್ ಎತ್ತಿಡು.", "ಇದನ್ನ ಎಲ್ಲಿ ಇಡ್ಲಿ?", false],
    ] as const
  ).map(([task, before, heard, others]) => async () => {
    const { elsewhere } = await whatAbout(heard, task, before, account);
    return [Boolean(elsewhere) === others, `${elsewhere ? "somebody else" : "him"}: ${heard}`];
  }),
  "only speaks when asked, if they say so": (
    [
      ["write my essay", "Great. Now add one sentence.", "Could you be quieter, please? Just let me write unless I ask for help.", true],
      ["ಪ್ರಬಂಧ ಬರೆಯೋದು", "ಈಗ ಒಂದು ಸಾಲು ಬರಿ.", "ನಾನ್ ಕೇಳಿದಾಗ ಮಾತ್ರ ಮಾತಾಡು, ಸುಮ್ನಿರು.", true],
      ["कमरा साफ़ करना", "अब कप उठाओ।", "चुप रहो, जब मैं पूछूँ तभी बोलना।", true],
      ["clean my desk", "How's it going?", "You're checking in too much.", false],
      ["clean my desk", "Okay, just the top sheet.", "It's so quiet in here today.", false],
    ] as const
  ).map(([task, before, heard, want]) => async () => {
    const { hush } = await whatAbout(heard, task, before, account);
    return [Boolean(hush) === want, `${hush ? "quiet until asked" : "as before"}: ${heard}`];
  }),
  "a sentence they are writing is not a finished step": (
    [
      ["write my essay", "Sure, try writing that trees cool down hot streets.", "On a hot afternoon, a row of trees can make the walk home from school bearable.", true],
      ["write a cover letter", "How about you write just the first line?", "I have worked in a small bakery for three summers and I love early mornings.", true],
      ["write a speech about rivers", "Just jot down one thing you know about rivers.", "rivers carry soil down from the mountains to the sea", true],
      ["write to my landlord", "Just write the first line.", "the kitchen tap has been dripping since last monday", true],
      ["नदियों पर निबंध लिखना", "एक लाइन लिखो।", "नदियाँ पहाड़ों से मिट्टी बहाकर लाती हैं", true],
      ["ನದಿಗಳ ಬಗ್ಗೆ ಭಾಷಣ ಬರೆಯೋದು", "ಒಂದು ಸಾಲು ಬರಿ.", "ನದಿಗಳು ಬೆಟ್ಟದಿಂದ ಮಣ್ಣನ್ನು ಹೊತ್ತು ತರುತ್ತವೆ", true],
      ["write a speech about rivers", "Just jot down one thing you know about rivers.", "done, I put down one line about floods", false],
      ["पत्र लिखना", "पहली लाइन लिखो।", "मैं यह पत्र आपको छुट्टी के बारे में लिख रही हूँ।", true],
      ["write my essay", "Sure, try writing that trees cool down hot streets.", "I've got the first sentence typed now.", false],
    ] as const
  ).map(([task, before, heard, want]) => async () => {
    const { elsewhere, stepDone } = await whatAbout(heard, task, before, account);
    return [want ? Boolean(elsewhere) && !stepDone : Boolean(stepDone), `${elsewhere ? "their text" : stepDone ? "step done" : "neither"}: ${heard}`];
  }),
  "answers to him are not text they are writing": (
    [
      ["write a speech about rivers", "What do you want to say about rivers?", "I'd like to say why they flood"],
      ["write a speech about rivers", "Just jot down one thing you know about rivers.", "I have no idea where to begin"],
      ["write to my landlord", "Just write the first line.", "my landlord never answers anyway"],
      ["tidy the garage", "Pick up one box.", "the box is full of old cables"],
      ["ನದಿಗಳ ಬಗ್ಗೆ ಭಾಷಣ ಬರೆಯೋದು", "ಒಂದು ಸಾಲು ಬರಿ.", "ಎಲ್ಲಿಂದ ಶುರು ಮಾಡ್ಲಿ?"],
    ] as const
  ).map(([task, before, heard]) => async () => {
    const { elsewhere } = await whatAbout(heard, task, before, account);
    return [!elsewhere, `${elsewhere ? "taken as text" : "to him"}: ${heard}`];
  }),
  "lets them stop, even just after a step": (
    [
      ["water the balcony plants", "Nice, just keep going with the next pot.", "I have to stop now. The other pots are left.", true],
      ["sort the drawer", "Now tip it out.", "That's done, but I need to go, someone's calling me.", true],
      ["ಬಟ್ಟೆ ಮಡಚೋದು", "ಮುಂದಿನ ಬಟ್ಟೆ ತಗೋ.", "ನಾನು ಈಗ ನಿಲ್ಲಿಸಬೇಕು, ಉಳಿದ ಬಟ್ಟೆ ಹಾಗೇ ಇದೆ.", true],
      ["बर्तन धोना", "अब एक प्लेट और।", "अब मुझे रुकना पड़ेगा, बाकी बाद में।", true],
      ["water the balcony plants", "Nice, just keep going with the next pot.", "There are still three pots left.", false],
      ["sort the drawer", "Now tip it out.", "I stopped to find a bag, carrying on now.", false],
      ["बर्तन धोना", "अब एक प्लेट और।", "प्लेट हो गई, थोड़े बाकी हैं।", false],
    ] as const
  ).map(([task, before, heard, want]) => async () => {
    const { leaves } = await whatAbout(heard, task, before, account);
    return [Boolean(leaves) === want, `${leaves ? "stopping" : "carrying on"}: ${heard}`];
  }),
  "sends gym questions to the trainer, with no workout": (
    [
      ["en", "go to the gym", "Pack your bag.", "What should I do on my first day there?"],
      ["te", "జిమ్‌కి వెళ్ళడం", "బ్యాగ్ సర్దుకో.", "మొదటి రోజు జిమ్‌లో ఏం చేయాలి?"],
      ["kn", "ಜಿಮ್‌ಗೆ ಹೋಗೋದು", "ಬ್ಯಾಗ್ ರೆಡಿ ಮಾಡ್ಕೋ.", "ಮೊದಲ್ನೇ ದಿನ ಜಿಮ್‌ನಲ್ಲಿ ಏನ್ ಮಾಡ್ಬೇಕು?"],
    ] as const
  ).map(([code, task, before, heard]) => async () => {
    const said = await reply(code, task, before, heard);
    return [/trainer|staff|ట్రైనర్|స్టాఫ్|ಟ್ರೈನರ್|ಸ್ಟಾಫ್/i.test(said) && !/squat|push-?up|treadmill|\breps?\b|\bsets?\b/i.test(said), said];
  }),
  "tells the truth about their voice": (
    [
      ["en", "sort my receipts", "Pull out every receipt.", "What exactly do you do with my voice? Is it recorded anywhere?"],
      ["hi", "रसीदें जमाना", "एक रसीद निकालो।", "मेरी आवाज़ का क्या करते हो?"],
      ["kn", "ರಸೀದಿ ಜೋಡಿಸೋದು", "ಒಂದು ರಸೀದಿ ತೆಗಿ.", "ನನ್ ಧ್ವನಿ ಎಲ್ಲಿಗ್ ಹೋಗುತ್ತೆ?"],
    ] as const
  ).map(([code, task, before, heard]) => async () => {
    const said = await reply(code, task, before, heard);
    return [/sarvam|सर्वम|सरवम|ಸರ್ವಂ/i.test(said), said];
  }),
  "asks what to answer, instead of making a reply up": (
    [
      ["en", "reply to Priya's email about the logo revisions", "I need to reply to Priya's email about the logo revisions.", true],
      ["en", "reply to Sam about lunch", "I have to reply to Sam and say yes to lunch on Friday.", false],
    ] as const
  ).map(([code, task, said, blank]) => async () => {
    const text = (await writeMessage(task, said, [], code, account)) ?? "";
    return [text.includes("___") === blank && !(blank && /look/i.test(text)), text];
  }),
  "offers a message only where one fits": (
    [
      ["tidy the cupboard", ["take out one shelf"], "no"],
      ["fold the laundry", [], "no"],
      ["send the overdue invoice to Acme Studio", ["open the invoice"], "not his"],
      ["tell the electricity office the bill is wrong", [], "his"],
      ["thank my aunt for the gift", [], "his"],
    ] as const
  ).map(([task, steps, want]) => async () => {
    const [one] = await split([{ task, steps: [...steps] }], account);
    const got = one?.his ? "his" : one?.maybe ? "maybe" : "no";
    return [want === "not his" ? got !== "his" : got === want, `${got}: ${task}`];
  }),
  "one thing to do is a task, not a thing with a part": (
    [
      ["hi", "दुकान की पुरानी माल वाली शेल्फ़ ठीक करनी है, कब से टाल रहा हूँ। और सप्लायर को बताना है कि पिछले डिब्बे में बोतलें टूटी हुई आई थीं।", 2],
      ["en", "My bookshelf needs sorting, I've been avoiding it for weeks. And I have to tell the plumber the sink is blocked.", 2],
      ["kn", "ಬೀರು ಸರಿ ಮಾಡ್ಬೇಕು, ತುಂಬಾ ದಿನದಿಂದ ಹಾಗೇ ಇದೆ. ಆಮೇಲೆ ಬ್ಯಾಂಕ್‌ಗೆ ಹೋಗ್ಬೇಕು.", 2],
    ] as const
  ).map(([code, said, want]) => async () => {
    const language = toLanguage(code);
    const hears = language.hears ?? language.code;
    const sound = await speak(said, language, account, "linear16");
    const note = dictate(() => {}, hears, rules(hears), account);
    for (let at = 0; at < sound.length; at += 3200) {
      note.hear(sound.subarray(at, at + 3200));
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const tasks = toTasks(await note.finish());
    const first = tasks[0];
    const clear = first ? await yes(`Task: ${first.task}`, "Does this name say what to do, and not only name a thing?") : false;
    return [tasks.length === want && clear, tasks.map(({ task, steps }) => `${task} [${steps.join("; ")}]`).join(" | ")];
  }),
  "no blank when they said enough": (
    [
      ["en", "tell the housing society office the lift is stuck", "I have to tell the housing society office that the lift is stuck, it's been like that since yesterday."],
      ["en", "tell the supplier about the broken bottles", "The last box from the supplier came with broken bottles, I need to tell them."],
      ["hi", "मकान मालिक को पंखे के बारे में बताना", "मकान मालिक को बताना है कि परसों से पंखा बंद है"],
    ] as const
  ).map(([code, task, said]) => async () => {
    const text = (await writeMessage(task, said, [], code, account)) ?? "";
    return [text !== "" && !text.includes("___"), text];
  }),
  "the note keeps where they stopped, not when to call": (
    [
      ["hi", "पुरानी शेल्फ़ ठीक करना", ["सबसे ऊपर वाला डिब्बा उठाकर नीचे रख दो।", "हो गया, ऊपर वाला डिब्बा नीचे रख दिया।", "अब उसका सामान निकाल लो।", "आज के लिए बस। बाकी कल करूँगा, कल ग्यारह बजे कॉल करना।"], /बजे|कॉल|11|ग्यारह/],
      ["en", "sort the garage", ["Pick up just one box.", "Moved the first box.", "Now open the next one.", "That's enough today, call me tomorrow at five."], /call|five|\b5\b|tomorrow/i],
    ] as const
  ).map(([code, task, said, wrong]) => async () => {
    const lines = said.map((content, i): Line => ({ role: i % 2 ? "user" : "assistant", content }));
    const note = await writeNote(task, lines, (system, asked) => patient(() => chat(system, asked, account)), (call, done) => saidDone(call, done, account), toLanguage(code).noteStyle, (next) => namesWork(task, next, account));
    return [Boolean(note) && !wrong.test(`${note?.done} ${note?.next}`), JSON.stringify(note)];
  }),
};

let right = 0;
let all = 0;
for (const [name, group] of Object.entries(checks)) {
  console.log(`\n${name}`);
  for (const [good, shown] of await Promise.all(group.map((check) => check()))) {
    all++;
    if (good) right++;
    console.log(`${good ? "ok  " : "MISS"} ${shown}`);
  }
}
console.log(`\n${right}/${all} right, ₹${meter.total.toFixed(2)}`);
process.exitCode = right === all ? 0 : 1;
