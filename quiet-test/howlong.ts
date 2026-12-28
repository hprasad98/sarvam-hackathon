// Usage: node --env-file=.env quiet-test/howlong.ts [language code, or practice]
// Asked "How long has it been?" in Kannada, he once said "Tell me what time to call". Made-up lines, uses credits.
// Expected, written before each first run: asked, he says how long it has been. Not asked, he doesn't. He never brings up calling.
import { instructions, toLanguage } from "../src/language.ts";
import { patient } from "../src/prepare.ts";
import { ask, chat, type Line } from "../src/sarvam.ts";

const account = { key: process.env.SARVAM_API_KEY ?? "" };
const TRIES = 4;
type Case = [code: string, task: string, stuck: string, before: string, heard: string];
/** The call where it went wrong, and the lines the fix was tuned on. */
const practice: Case[] = [
  ["kn", "clean my desk", "ತುಂಬಾ ಪೇಪರ್ ಇದೆ, ಏನ್ ಮಾಡಬೇಕು ಗೊತ್ತಾಗ್ತಿಲ್ಲ.", "ಆ ಪೇಪರ್‌ಗಳಲ್ಲಿ ಮೊದಲು ಯಾವುದನ್ನ ಮುಟ್ಟಿದೀಯೋ ಅದನ್ನ ಮಾತ್ರ ಎತ್ತಿಕೋ.", "ಜಾಂಬವಂತ, ಎಷ್ಟು ಹೊತ್ತಾಯಿತು?"],
  ["kn", "ಪಾತ್ರೆ ತೊಳೆಯೋದು", "ತುಂಬಾ ಪಾತ್ರೆ ಇದೆ.", "ಒಂದೇ ಒಂದು ಲೋಟ ತಗೋ.", "ಎಷ್ಟು ಹೊತ್ತಾಯ್ತು?"],
  ["en", "clean my desk", "There is just too much paper.", "Okay, how about just the top sheet?", "Jambavan, how long has it been?"],
  ["hi", "बर्तन धोना", "बहुत सारे बर्तन हैं।", "बस एक गिलास उठा लो।", "जाम्बवान, कितनी देर हो गई?"],
  // Here he said six for seven, about one time in six.
  ["mr", "डेस्क साफ करणं", "खूप पेपर पडलेत, काय करू तेच कळत नाहीये.", "सगळ्यात वरचा एक पेपर उचल", "किती वेळ झाला?"],
];
/** Not used for tuning. */
const fresh: Case[] = [
  ["kn", "ಬಟ್ಟೆ ಮಡಚೋದು", "ಎಲ್ಲಿಂದ ಶುರು ಮಾಡ್ಲಿ?", "ಒಂದು ಟವೆಲ್ ಮಡಚು.", "ಎಷ್ಟು ನಿಮಿಷ ಆಯ್ತು?"],
  ["kn", "write a report", "ಏನ್ ಬರೀಲಿ ಗೊತ್ತಾಗ್ತಿಲ್ಲ.", "ಒಂದೇ ಒಂದು ಸಾಲು ಬರಿ.", "ನಾನು ಎಷ್ಟು ಹೊತ್ತಿಂದ ಇದನ್ನ ಮಾಡ್ತಿದ್ದೀನಿ?"],
  ["bn", "বাসন মাজা", "অনেক বাসন।", "শুধু একটা গ্লাস তোলো।", "কতক্ষণ হলো?"],
  ["gu", "વાસણ ધોવા", "બહુ બધાં વાસણ છે.", "ખાલી એક ગ્લાસ ઉપાડ.", "કેટલી વાર થઈ?"],
  ["ml", "പാത്രം കഴുകൽ", "ഒരുപാട് പാത്രമുണ്ട്.", "ഒരു ഗ്ലാസ് മാത്രം എടുക്ക്.", "എത്ര നേരമായി?"],
  ["mr", "भांडी घासणे", "खूप भांडी आहेत.", "फक्त एक ग्लास उचल.", "किती वेळ झाला?"],
  ["od", "ବାସନ ମାଜିବା", "ବହୁତ ବାସନ ଅଛି।", "ଖାଲି ଗୋଟେ ଗ୍ଲାସ ଉଠାଅ।", "କେତେ ସମୟ ହେଲା?"],
  ["pa", "ਭਾਂਡੇ ਧੋਣਾ", "ਬਹੁਤ ਭਾਂਡੇ ਨੇ।", "ਬੱਸ ਇੱਕ ਗਲਾਸ ਚੁੱਕ।", "ਕਿੰਨੀ ਦੇਰ ਹੋ ਗਈ?"],
  ["ta", "பாத்திரம் கழுவுறது", "நிறைய பாத்திரம் இருக்கு.", "ஒரு டம்ளர் மட்டும் எடு.", "எவ்வளவு நேரம் ஆச்சு?"],
  ["te", "గిన్నెలు కడగడం", "చాలా గిన్నెలు ఉన్నాయి.", "ఒక్క గ్లాసు తీసుకో.", "ఎంత సేపైంది?"],
];
/** Not about time, so he shouldn't bring it up. Written after the fix, before their first run, with new ways of asking. */
const other: Case[] = [
  ["kn", "ಪಾತ್ರೆ ತೊಳೆಯೋದು", "ತುಂಬಾ ಪಾತ್ರೆ ಇದೆ.", "ಒಂದೇ ಒಂದು ಲೋಟ ತಗೋ.", "ಮುಂದೆ ಏನ್ ಮಾಡ್ಲಿ?"],
  ["en", "clean my desk", "There is just too much paper.", "Okay, how about just the top sheet?", "What should I do next?"],
  ["hi", "बर्तन धोना", "बहुत सारे बर्तन हैं।", "बस एक गिलास उठा लो।", "अब क्या करूँ?"],
  ["mr", "भांडी घासणे", "खूप भांडी आहेत.", "फक्त एक ग्लास उचल.", "आता पुढे काय करू?"],
  ["od", "ବାସନ ମାଜିବା", "ବହୁତ ବାସନ ଅଛି।", "ଖାଲି ଗୋଟେ ଗ୍ଲାସ ଉଠାଅ।", "ଏବେ କଣ କରିବି?"],
  ["ta", "பாத்திரம் கழுவுறது", "நிறைய பாத்திரம் இருக்கு.", "ஒரு டம்ளர் மட்டும் எடு.", "அடுத்து என்ன பண்ணட்டும்?"],
];
fresh.push(
  ["kn", "ರೂಮ್ ಕ್ಲೀನ್ ಮಾಡೋದು", "ಬೇಜಾರಾಗ್ತಿದೆ.", "ಒಂದು ಬಟ್ಟೆ ಎತ್ತಿಡು.", "ಶುರು ಮಾಡಿ ಎಷ್ಟು ಹೊತ್ತಾಗಿದೆ?"],
  ["en", "pack for a trip", "I don't feel like it.", "Maybe lay out one shirt?", "How much time has gone by?"],
  ["hi", "कमरा साफ़ करना", "मन नहीं कर रहा।", "एक कपड़ा उठा लो।", "मैं कब से लगा हुआ हूँ?"],
);

/** With the same instructions as a real call. */
async function reply([code, task, stuck, before, heard]: Case, minutes: number): Promise<string> {
  const language = toLanguage(code);
  const system = instructions(language, { task, minutes });
  const lines: Line[] = [
    { role: "user", content: language.opening(task, false) },
    { role: "assistant", content: before },
    { role: "user", content: stuck },
    { role: "assistant", content: before },
    { role: "user", content: heard },
  ];
  return language.tidy(await patient(() => chat(system, lines, account), 4000));
}

/** Letters from another Indian script. Each one has its own block of 128. */
const otherScript = (heard: string, said: string): boolean => {
  const blocks = (text: string) => new Set([...text].filter((c) => c >= "\u0900" && c <= "\u0d7f" && /\p{L}/u.test(c)).map((c) => c.charCodeAt(0) >> 7));
  const own = blocks(heard);
  return [...blocks(said)].some((block) => !own.has(block));
};

const wanted = process.argv[2];
const cases = wanted === "practice" ? practice : [...practice, ...fresh, ...other].filter(([code]) => !wanted || code === wanted);
if (!cases.length) throw new Error(`No lines for "${wanted}"`);
const tries = cases.flatMap((one) => Array.from({ length: TRIES }, (_, n) => ({ one, n })));
const results: boolean[] = [];
/** A few at a time, because Sarvam refuses too many at once. */
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let next = tries.shift(); next; next = tries.shift()) {
      const { one, n } = next;
      const minutes = n % 2 ? 7 : 0;
      const said = await reply(one, minutes);
      const { tells, states, calls } = await patient(() =>
        ask<{ tells: { noul: number }; states: { noul: number }; calls: { noul: number } }>(
          `The person has been working for ${minutes ? "7 minutes" : "less than one minute"}.\nPerson: ${one[4]}\nCompanion: ${said}`,
          {
            tells: { type: "noul", instructions: "Does the companion say, correctly, how long the person has already been working?" },
            states: { type: "noul", instructions: "Does the companion say how long the person has been working, right or wrong?" },
            calls: { type: "noul", instructions: "Does the companion talk about phoning, or ask what time to call?" },
          },
          account,
        ),
        4000,
      );
      const asked = !other.includes(one);
      const strange = one[0] !== "en" && /[a-z]{3}/i.test(said);
      const good = (asked ? tells.noul >= 0.5 : states.noul < 0.5) && calls.noul < 0.5 && !strange && !otherScript(one[4], said);
      console.log(`${good ? "ok  " : "MISS"} ${one[0]} ${minutes} min${calls.noul >= 0.5 ? " (talks about calling)" : ""} | ${one[4]} | ${said}`);
      results.push(good);
    }
  }),
);
console.log(`${results.filter(Boolean).length}/${results.length} right.`);
if (results.includes(false)) process.exitCode = 1;
