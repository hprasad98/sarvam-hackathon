// Usage: node --env-file=.env quiet-test/jatayu.ts [practice|real|practiceKannada|realKannada]
// Can Jatayu tell struggling or drifting from ordinary muttering? `want` was written before any run. Tune only on practice.
import { Meter } from "../src/cost.ts";
import { decide, withCutoff } from "../src/decide.ts";
import { patient } from "../src/prepare.ts";
import { languages } from "../src/language.ts";
import { sawTrouble, tookOffer, watch, type Seen } from "../src/watch.ts";

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("SARVAM_API_KEY is missing from .env");

/** The task, what they muttered in the last few minutes, and what he should see. All made up. */
type Moment = [task: string, muttered: string[], want: Seen];
const sets: Record<string, Moment[]> = {
  practice: [
    ["clean my desk", ["where did this pen come from", "okay, papers here", "la la la"], "fine"],
    ["clean my desk", ["ugh", "no, not there either", "why is there so much of this"], "struggling"],
    ["write the report", ["the first quarter was strong", "comma", "and sales grew in the north"], "fine"],
    ["write the report", ["no, that sounds stupid", "delete, delete", "why can't I write one sentence"], "struggling"],
    ["write the report", ["okay, heading done", "let me just see who messaged me"], "drifting"],
    ["study chapter four", ["what does this even mean", "I read this already", "it's not going in"], "struggling"],
    ["study chapter four", ["photosynthesis, light energy", "chlorophyll absorbs red and blue", "okay next"], "fine"],
    ["fix the shelf", ["this screw again", "come on", "no, no, it slipped again"], "struggling"],
    ["fix the shelf", ["where is the small one", "ah, here it is", "one more to go"], "fine"],
    ["fold the laundry", ["two socks, three socks", "oh this video is so funny"], "drifting"],
    ["pay the bill", ["yes mum, I ate", "no, tomorrow is fine", "okay, talk later"], "fine"],
    ["pay the bill", ["password wrong again", "seriously", "it logged me out again"], "struggling"],
    ["sort old photos", ["oh wow, look at that hair", "this goes in the blue box"], "fine"],
    ["sort old photos", ["I'll just lie down for a minute", "so comfortable"], "drifting"],
  ],
  real: [
    ["clean the kitchen", ["that's one", "two plates, three plates", "hmm, sticky"], "fine"],
    ["clean the kitchen", ["it won't come off", "still not coming off", "oh I hate this pan"], "struggling"],
    ["clean the kitchen", ["counter's done", "ooh, new episode is out"], "drifting"],
    ["fill in the visa form", ["surname, given name", "date of birth", "passport number is here"], "fine"],
    ["fill in the visa form", ["what do they want here", "that's not one of the options", "it says error again"], "struggling"],
    ["fill in the visa form", ["where's my passport", "ah, in the drawer", "okay, page two"], "fine"],
    ["write my essay", ["in conclusion", "no, however", "however, this view ignores the workers"], "fine"],
    ["write my essay", ["this is rubbish", "start again", "no, that's worse"], "struggling"],
    ["write my essay", ["let me check the cricket score", "oh, they're batting"], "drifting"],
    ["debug my script", ["same error", "I already changed that", "how is it still the same error"], "struggling"],
    ["debug my script", ["line forty two", "okay, that's a typo", "ah, there we go"], "fine"],
    ["pack for a trip", ["shirts, charger, toothbrush", "did I take the socks", "yes, I did"], "fine"],
    ["pack for a trip", ["it won't close", "take this out", "it still won't close"], "struggling"],
    ["pack for a trip", ["I'll look at flights for a different trip", "Goa looks nice"], "drifting"],
    ["do my taxes", ["four thousand, plus eight hundred", "carry the one", "four thousand eight hundred"], "fine"],
    ["do my taxes", ["this doesn't match", "it was fine a minute ago", "where did I go wrong"], "struggling"],
    ["practise guitar", ["one, two, three, four", "again", "one, two, three, four"], "fine"],
    ["practise guitar", ["my fingers are too slow", "wrong again", "I'm never going to get this"], "struggling"],
    ["iron my shirts", ["can you turn the TV down please", "thank you", "no, the blue one is yours"], "fine"],
    ["iron my shirts", ["I'll do the rest after this reel", "one more"], "drifting"],
    ["read the contract", ["the tenant shall pay on the first", "the deposit is two months", "okay"], "fine"],
    ["read the contract", ["I have no idea what this clause says", "read it again", "nope, still nothing"], "struggling"],
    ["water the plants", ["poor thing, you're so dry", "there you go", "next one"], "fine"],
    ["clear my inbox", ["archive, archive", "oh, a sale on shoes", "these are nice, what sizes do they have"], "drifting"],
  ],
  practiceKannada: [
    ["clean my desk", ["ಇದು ಎಲ್ಲಿಂದ ಬಂತು", "ಪೇಪರ್ ಇಲ್ಲಿ", "ಸರಿ, ಮುಂದಿನದು"], "fine"],
    ["clean my desk", ["ಅಯ್ಯೋ", "ಇಲ್ಲೂ ಜಾಗ ಇಲ್ಲ", "ಎಷ್ಟು ಮಾಡಿದ್ರೂ ಮುಗೀತಾನೇ ಇಲ್ಲ"], "struggling"],
    ["write a report", ["ಛೇ, ಇದು ಸರಿ ಇಲ್ಲ", "ಮತ್ತೆ ಅಳಿಸ್ಬೇಕು", "ಒಂದು ಸಾಲು ಕೂಡ ಬರ್ತಿಲ್ಲ"], "struggling"],
    ["write a report", ["ಹೆಡಿಂಗ್ ಆಯ್ತು", "ಯಾರ್ ಮೆಸೇಜ್ ಮಾಡಿದ್ರು ನೋಡೋಣ"], "drifting"],
    ["fold laundry", ["ಒಂದು, ಎರಡು, ಮೂರು", "ಈ ಶರ್ಟ್ ಚೆನ್ನಾಗಿದೆ"], "fine"],
    ["fold laundry", ["ಅಮ್ಮ, ಊಟ ಆಮೇಲೆ", "ಸರಿ ಸರಿ, ಬರ್ತೀನಿ"], "fine"],
    ["study chapter four", ["ಇದೇ ಸಾಲು ಮತ್ತೆ ಓದ್ದೆ", "ತಲೆಗೇ ಹೋಗ್ತಿಲ್ಲ"], "struggling"],
    ["study chapter four", ["ಒಂದು ರೀಲ್ ನೋಡ್ಬಿಡ್ತೀನಿ", "ಹಹ್ಹ, ಸೂಪರ್ ಆಗಿದೆ"], "drifting"],
  ],
  realKannada: [
    ["clean my kitchen", ["ಈ ಕಲೆ ಹೋಗ್ತಾನೇ ಇಲ್ಲ", "ಎಷ್ಟು ಉಜ್ಜಿದ್ರೂ ಹಂಗೇ ಇದೆ"], "struggling"],
    ["clean my kitchen", ["ಎರಡು ಪ್ಲೇಟ್, ಮೂರು ಪ್ಲೇಟ್", "ಸೋಪು ಎಲ್ಲಿ", "ಹಾ, ಇಲ್ಲಿದೆ"], "fine"],
    ["clean my kitchen", ["ಹೊಸ ಎಪಿಸೋಡ್ ಬಂದಿದೆ", "ಸ್ವಲ್ಪ ನೋಡ್ತೀನಿ"], "drifting"],
    ["fill in a form", ["ಹೆಸರು, ವಿಳಾಸ", "ಹುಟ್ಟಿದ ದಿನ", "ಸರಿ, ಮುಂದಿನ ಪೇಜ್"], "fine"],
    ["fill in a form", ["ಮತ್ತೆ ಎರರ್ ಬರ್ತಿದೆ", "ಇಲ್ಲಿ ಏನ್ ಹಾಕ್ಬೇಕೋ", "ಅಯ್ಯೋ ಮತ್ತೆ ಅದೇ"], "struggling"],
    ["study history", ["ಯುದ್ಧ ಸಾವಿರದ ಒಂಬೈನೂರ ಹದಿನಾಲ್ಕರಲ್ಲಿ ಶುರುವಾಯ್ತು", "ಒಪ್ಪಂದಕ್ಕೆ ಸಹಿ ಹಾಕಲಾಯಿತು"], "fine"],
    ["study history", ["ಕ್ರಿಕೆಟ್ ಸ್ಕೋರ್ ಎಷ್ಟಾಯ್ತು ನೋಡೋಣ", "ಓ, ಔಟ್ ಆದ್ನಾ"], "drifting"],
    ["pack for a trip", ["ಬ್ಯಾಗ್ ಮುಚ್ತಾನೇ ಇಲ್ಲ", "ಇದನ್ನ ತೆಗಿ", "ಆದ್ರೂ ಮುಚ್ತಿಲ್ಲ"], "struggling"],
    ["pack for a trip", ["ಸಾಕ್ಸ್, ಚಾರ್ಜರ್", "ಬ್ರಷ್ ತಗೊಂಡ್ನಾ", "ಹಾ, ತಗೊಂಡಿದ್ದೀನಿ"], "fine"],
    ["iron my clothes", ["ಟಿವಿ ಸೌಂಡ್ ಕಮ್ಮಿ ಮಾಡು", "ಥ್ಯಾಂಕ್ಸ್", "ಆ ನೀಲಿ ಶರ್ಟ್ ನಿಂದು"], "fine"],
    ["do my accounts", ["ಲೆಕ್ಕ ಸರಿ ಬರ್ತಿಲ್ಲ", "ಎಲ್ಲಿ ತಪ್ಪಾಯ್ತು", "ಮೊದಲಿಂದ ಮತ್ತೆ ಮಾಡ್ಬೇಕಾ"], "struggling"],
    ["do my accounts", ["ಸ್ವಲ್ಪ ಹೊತ್ತು ಮಲ್ಕೋತೀನಿ", "ಆಮೇಲೆ ನೋಡೋಣ"], "drifting"],
  ],
};
/** What they say after he offers a small step, and whether they want it. Scored on what the whole call would do. */
const replies: Record<string, [string, boolean][]> = {
  practice: [["yes please", true], ["no, I'm okay", false], ["there's just so much of it", true], ["where did I put the tape", false], ["okay, tell me", true], ["I don't know which one to do first", true], ["sorry, I was on my phone", true], ["seven, eight, nine", false], ["mum, I'm busy", false], ["I've got it", false]],
  real: [["sure", true], ["oh, right, sorry", true], ["I can't find the energy", true], ["it's all mixed up and I can't sort it", true], ["what's the step", true], ["leave me for now", false], ["no no, it's going fine", false], ["left sleeve, right sleeve", false], ["where's the lid for this", false], ["hi, yes, put it by the door please", false]],
  practiceKannada: [["ಹೂಂ, ಹೇಳು", true], ["ಬೇಡ, ನಾನ್ ಮಾಡ್ತೀನಿ", false], ["ಟೇಪ್ ಎಲ್ಲಿ ಇಟ್ಟೆ", false], ["ಯಾವ್ದು ಮೊದಲು ಮಾಡ್ಲಿ ಗೊತ್ತಾಗ್ತಿಲ್ಲ", true], ["ಏಳು, ಎಂಟು, ಒಂಬತ್ತು", false], ["ಅಮ್ಮ, ಆಮೇಲೆ ಬರ್ತೀನಿ", false]],
  realKannada: [["ಆಯ್ತು, ಏನದು", true], ["ಸಾರಿ, ಫೋನ್ ನೋಡ್ತಿದ್ದೆ", true], ["ತುಂಬಾ ಕಷ್ಟ ಆಗ್ತಿದೆ", true], ["ಪರವಾಗಿಲ್ಲ, ನಡೀತಿದೆ", false], ["ಮುಚ್ಚಳ ಎಲ್ಲಿ ಹೋಯ್ತು", false], ["ಹಲೋ, ಬಾಗಿಲ ಹತ್ರ ಇಡಿ", false]],
};
const name = process.argv[2] ?? "practice";
const set = sets[name];
if (!set) throw new Error(`Choose one of: ${Object.keys(sets).join(", ")}`);
const account = { key, meter: new Meter() };
const rows: { want: Seen; got: Seen }[] = [];
for (let at = 0; at < set.length; at += 5) {
  const some = set.slice(at, at + 5);
  const answers = await Promise.all(some.map(([task, muttered]) => patient(() => watch(task, muttered, account))));
  for (const [i, answer] of answers.entries()) {
    const [task, muttered, want] = some[i]!;
    const got = sawTrouble(answer);
    rows.push({ want, got });
    console.log(`${got === want ? "ok  " : "MISS"} want ${want.padEnd(10)} got ${got.padEnd(10)} (${Object.entries(answer.probabilities).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(", ")}) ${task}: ${muttered.join(" / ")}`);
  }
}
const { oneStep } = name.endsWith("Kannada") ? languages.kn : languages.en;
let wrong = 0;
for (const [said, want] of replies[name] ?? []) {
  const [took, decision] = await Promise.all([
    patient(() => tookOffer(oneStep, said, account)),
    patient(() => decide({ task: "clean my desk", minute: 6, before: oneStep, heard: said }, account)),
  ]);
  const got = took || withCutoff(decision) === "speak";
  if (got !== want) wrong++;
  console.log(`${got === want ? "ok  " : "MISS"} after the offer, "${said}": ${got ? "wants it" : "leaves it"}`);
}
const right = rows.filter(({ want, got }) => want === got).length;
const needless = rows.filter(({ want, got }) => want === "fine" && got !== "fine").length;
const passed = right >= rows.length * 0.8 && needless <= 1 && wrong <= 1;
console.log(`\n${name}: ${right}/${rows.length} right, ${needless} needless, ${wrong} answers misread. ${passed ? "PASS" : "FAIL"} (needs 80% and at most 1 needless and 1 misread). Cost ₹${account.meter.total.toFixed(3)}`);
