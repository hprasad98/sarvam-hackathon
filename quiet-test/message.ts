// Which tasks he offers to write, and the messages he writes. Uses credits. Read the messages too: passing is not enough.
// Usage: node --env-file=.env quiet-test/message.ts [practice|real|fresh|bare|bare-fresh|bare-new]
import { split, toEnglishName, translate, writeMessage } from "../src/message.ts";

/** Written before any run. his = finished by sending a written message. */
type Sort = [task: string, want: "his" | "yours"];
/** `must`: words or numbers from their own words that the message needs. `never`: things nobody said. */
interface Write { language: string; task: string; said: string; others?: string[]; must: RegExp[]; never?: RegExp; blank?: boolean; to?: string }

const sorts: Record<string, Sort[]> = {
  practice: [
    ["tell the owner about the leaking tap", "his"], ["reply to the school about the trip", "his"], ["ask Ravi for the notes", "his"],
    ["do the dishes", "yours"], ["pay the electricity bill", "yours"], ["go to the gym", "yours"], ["write my project report", "yours"], ["call the dentist", "yours"],
    ["ಓನರ್‌ಗೆ ನಲ್ಲಿ ಬಗ್ಗೆ ಮೆಸೇಜ್ ಮಾಡೋದು", "his"], ["ಬಟ್ಟೆ ಮಡಚೋದು", "yours"],
  ],
  real: [
    ["thank my aunt for the gift", "his"], ["complain to the shop about the broken fan", "his"], ["let my manager know I'll be late", "his"], ["email the bank about my card", "his"],
    ["practise guitar", "yours"], ["buy vegetables", "yours"], ["sign the school form", "yours"], ["study for the maths test", "yours"], ["phone my grandmother", "yours"], ["clean the fridge", "yours"],
    ["ಟೀಚರ್‌ಗೆ ಫೀಸ್ ಬಗ್ಗೆ ಕೇಳೋದು", "his"], ["ಪಾತ್ರೆ ತೊಳೆಯೋದು", "yours"], ["मकान मालिक को नल के बारे में बताना", "his"], ["कमरा साफ़ करना", "yours"],
  ],
};
const writes: Record<string, Write[]> = {
  practice: [
    { language: "en-IN", task: "tell the owner about the leaking tap", said: "The kitchen tap is leaking, I have to tell the owner. The dishes are piled up.", others: ["do the dishes"], must: [/kitchen/i, /tap/i], never: /dish|days|week|yesterday/i, to: "hi-IN" },
    { language: "en-IN", task: "email the bank about my card", said: "I need to email the bank about my card.", must: [/card/i], never: /lost|stolen|block|expired/i, blank: true },
    { language: "kn-IN", task: "ಸ್ಕೂಲಿಗೆ ಫೀಸ್ ಬಗ್ಗೆ ಕೇಳೋದು", said: "ಸ್ಕೂಲಿಗೆ ಫೀಸ್ ಯಾವಾಗ ಕಟ್ಬೇಕು ಅಂತ ಕೇಳ್ಬೇಕು", must: [/ಫೀಸ್|ಶುಲ್ಕ/], to: "en-IN" },
  ],
  real: [
    { language: "en-IN", task: "let my manager know I'll be late", said: "I have to tell my manager I'll be 20 minutes late tomorrow, and then iron my shirt.", others: ["iron my shirt"], must: [/20|twenty/i, /tomorrow/i], never: /shirt|traffic|sorry for the late|doctor/i, to: "ta-IN" },
    { language: "en-IN", task: "thank my aunt for the gift", said: "Thank my aunt for the gift.", must: [/gift/i], never: /birthday|wedding|book|sweater|dress/i, to: "kn-IN" },
    { language: "en-IN", task: "complain to the shop about the broken fan", said: "The fan I bought on Monday stopped working and I want my money back from the shop.", must: [/fan/i, /monday/i, /refund|money/i], never: /₹|\d{3}/, to: "mr-IN" },
    { language: "en-IN", task: "ask Priya to change our meeting", said: "Ask Priya if we can move our meeting.", must: [/meeting/i], never: /monday|tuesday|wednesday|thursday|friday|tomorrow|\d/i },
    { language: "hi-IN", task: "मकान मालिक को नल के बारे में बताना", said: "किचन का नल टपक रहा है, मकान मालिक को बताना है", must: [/नल/], never: /दिन|हफ़्ते/, to: "kn-IN" },
    { language: "kn-IN", task: "ರವಿಗೆ ನೋಟ್ಸ್ ಕೇಳೋದು", said: "ರವಿ ಹತ್ರ ಗಣಿತದ ನೋಟ್ಸ್ ಕೇಳ್ಬೇಕು", must: [/ನೋಟ್ಸ್/, /ಗಣಿತ/], to: "hi-IN" },
  ],
  fresh: [
    { language: "en-IN", task: "tell my teacher I'll miss class", said: "Tell my teacher I'll miss class on Thursday, and buy bread.", others: ["buy bread"], must: [/thursday/i, /class/i], never: /bread|sick|\bill\b|unwell|family|look into/i, to: "te-IN" },
    { language: "en-IN", task: "ask the courier about my parcel", said: "My parcel was supposed to come on the 12th and it hasn't, I should write to the courier.", must: [/parcel/i, /12/], never: /₹|address|tracking number/i, to: "bn-IN" },
    { language: "en-IN", task: "invite Meena for dinner", said: "Invite Meena for dinner on Saturday at 8.", must: [/meena/i, /saturday/i, /8|eight/i], never: /birthday|look into|sunday/i, to: "ml-IN" },
    { language: "en-IN", task: "write to the gym about my membership", said: "I have to write to the gym about my membership.", must: [/membership/i], never: /cancel|renew|expire|refund/i, blank: true, to: "gu-IN" },
    { language: "hi-IN", task: "बिजली वाले को मैसेज करना", said: "कल शाम से पंखा नहीं चल रहा, बिजली वाले को मैसेज करना है और सब्ज़ी लानी है", others: ["सब्ज़ी लाना"], must: [/पंखा/, /कल/], never: /सब्ज़ी|सब्जी/, to: "pa-IN" },
    { language: "kn-IN", task: "ಮ್ಯಾನೇಜರ್‌ಗೆ ರಜೆ ಕೇಳೋದು", said: "ಶುಕ್ರವಾರ ರಜೆ ಬೇಕು ಅಂತ ಮ್ಯಾನೇಜರ್‌ಗೆ ಕೇಳ್ಬೇಕು", must: [/ಶುಕ್ರವಾರ/, /ರಜೆ/], never: /ಹುಷಾರ|ಜ್ವರ|ಮದುವೆ/, to: "od-IN" },
  ],
  // Only a name for the task, as from a photo or a very short note. Anything more in the message is made up.
  bare: [
    { language: "en-IN", task: "tell the owner", said: "", others: ["do the dishes"], must: [], never: /tap|leak|water|rent|broken|repair|yesterday|fence|lease|about my/i, blank: true },
    { language: "en-IN", task: "message my landlord", said: "", must: [], never: /tap|leak|water|rent\b|broken|repair|yesterday|fence|lease|about my/i, blank: true },
    { language: "en-IN", task: "email the school", said: "", must: [], never: /tap|leak|fee|absent|leave|trip|classroom|homework|enrol|about my/i, blank: true },
    { language: "kn-IN", task: "ಓನರ್‌ಗೆ ಮೆಸೇಜ್ ಮಾಡೋದು", said: "", must: [], never: /ನಲ್ಲಿ ಸೋರ|ಸೋರ್ತ|ಬಾಡಿಗೆ|ನೀರು|ರಿಪೇರಿ|rent/, blank: true },
  ],
  // Unseen when the greeting-only rule was written.
  "bare-new": [
    { language: "en-IN", task: "tell the plumber about the shower", said: "The shower drips all night, tell the plumber. The cupboard door is loose too, I will fix it.", others: ["fix the cupboard door"], must: [/shower/i], never: /cupboard|loose|weeks?\b/i },
    { language: "en-IN", task: "tell the owner about the leaking tap", said: "", others: ["do the dishes"], must: [/tap/i], never: /kitchen|bath|room|yesterday|days|week/i },
    { language: "en-IN", task: "ask the tailor about my trousers", said: "Ask the tailor if my trousers are ready. Then water the plants. The hem was too long.", others: ["water the plants"], must: [/trousers/i, /ready/i], never: /plant|tomorrow|today|shirt/i },
    { language: "en-IN", task: "text my cousin", said: "", must: [], never: /wedding|birthday|visit|meet|leak|sorry/i, blank: true },
    { language: "en-IN", task: "write to HR", said: "I have to write to HR and wash the car.", others: ["wash the car"], must: [], never: /leave|salary|payslip|policy|car\b/i, blank: true },
    { language: "te-IN", task: "డాక్టర్‌కి మెసేజ్ పంపడం", said: "", must: [], never: /జ్వరం|నొప్పి|రిపోర్ట్|అపాయింట్‌మెంట్/, blank: true },
    { language: "en-IN", task: "email the college about the bus pass", said: "", must: [/bus pass/i], never: /lost|expired|renew|delay/i, blank: true },
    { language: "en-IN", task: "tell Sunil the match is at 6", said: "", must: [/match/i, /6|six/i], never: /pm|am\b|tomorrow|today|stadium/i },
    { language: "kn-IN", task: "ಅಕ್ಕನಿಗೆ ಮೆಸೇಜ್ ಕಳಿಸೋದು", said: "", must: [], never: /ಹಬ್ಬ|ಮದುವೆ|ಊಟ|ಬರ್ತೀ/, blank: true },
  ],
  "bare-fresh": [
    { language: "en-IN", task: "write to the electrician", said: "", must: [], never: /fan|light|switch|wire|wiring|power|leak|tap|tomorrow/i, blank: true },
    { language: "en-IN", task: "reply to Anita", said: "", must: [], never: /thank you for|meeting|dinner|party|leak|tap|sorry/i, blank: true },
    { language: "en-IN", task: "email the insurance company", said: "", must: [], never: /claim|renew|expire|accident|premium|leak/i, blank: true },
    { language: "hi-IN", task: "मकान मालिक को मैसेज करना", said: "", must: [], never: /नल|टपक|किराया|पानी|मरम्मत|ख़राब|खराब/, blank: true },
    { language: "ta-IN", task: "டீச்சருக்கு மெசேஜ் அனுப்புவது", said: "", must: [], never: /குழாய்|ஒழுகு|லீவு|விடுமுறை|காய்ச்சல்|கட்டண/, blank: true },
  ],
};

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("SARVAM_API_KEY is missing from .env");
const set = process.argv[2] && process.argv[2] in writes ? process.argv[2] : "real";
const account = { key };

const tasks = sorts[set] ?? [];
const his = await split(tasks.map(([task]) => ({ task, steps: [] })), account);
let sorted = 0;
tasks.forEach(([task, want], i) => {
  const got = his[i]?.his ? "his" : "yours";
  if (got === want) sorted++;
  console.log(`${got === want ? "ok  " : "MISS"} want ${want.padEnd(5)} got ${got.padEnd(5)} ${task}`);
});

let good = 0;
const all = writes[set] ?? [];
for (const { language, task, said, others = [], must, never, blank, to } of all) {
  const text = (await writeMessage(task, said, others, language, account)) ?? "";
  const wrong = [!text && "nothing came", ...must.filter((one) => !one.test(text)).map((one) => `missing ${one}`), never?.test(text) && `made up ${never.exec(text)?.[0]}`, blank && !text.includes("___") && "no blank"].filter(Boolean);
  if (!wrong.length) good++;
  console.log(`\n${wrong.length ? `MISS (${wrong.join(", ")})` : "ok  "} ${task}\n${text}`);
  if (!to || !text) continue;
  const theirs = await translate(text, language, to, account);
  console.log(theirs ? `-> ${toEnglishName(to)}: ${theirs.text}\n<- ${theirs.back}` : `-> ${toEnglishName(to)}: held back, the meaning changed`);
}
console.log(`\n${set}: sorted ${sorted}/${tasks.length}, messages ${good}/${all.length}`);
