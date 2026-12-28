# Stay on the line: guide for coding agents

A voice companion that stays on a call while someone works, and mostly keeps quiet. Read
[README.md](README.md) for what works today and [docs/decisions.md](docs/decisions.md) for why.

## Commands

| Command | Use |
|---|---|
| `npm start` | Run at http://localhost:3000 |
| `npm run dev` | The same, and restarts or refreshes by itself when you change a file |
| `npm run check` | Check types |
| `npm test` | Check the call rules, free |
| `npm install` | Install the packages and turn on the check before each commit |
| `npm run test:quiet`, `npm run test:replies` | Test decisions against Sarvam, uses credits |
| `npm run test:kannada` | The same decisions in Kannada, uses credits |
| `npm run test:live:kannada` | The four calls in Kannada, uses credits |
| `npm run test:jambavan`, `npm run test:jambavan:kannada` | Whether he reminds people only of true wins, uses credits. Read the output too |
| `npm run test:notice`, `npm run test:notice:kannada` | What he notices in mutters, uses credits |
| `npm run test:stopping`, `npm run test:stopping:kannada` | Whether a call ends done or only stopped, uses credits |
| `npm run test:done` | Whether "I'm done" ends the call and "the plates are done" doesn't, in English, Kannada and Hindi, uses credits. Run it after changing `src/habits.ts` |
| `npm run test:howlong` | Whether he says how long it has been when asked, in all 11 languages, and keeps it to himself when not asked, in 6 of them, uses credits. Add a language code for just one. Run it after changing `brief` or `instructions` in `src/language.ts` |
| `npm run test:prepare`, `npm run test:prepare:kannada` | What gets prepared, uses credits. Read the output, passing is not enough |
| `npm run test:plan`, `npm run test:plan:kannada` | What a voice note turns into, uses credits. Read the output too |
| `npm run test:grumble` | Whether he asks before giving advice when someone only grumbles, in English and Kannada, uses credits |
| `npm run test:message` | Which tasks he offers to write, the messages and their translations, uses credits. Add `-- practice`, `-- fresh`, `-- bare`, `-- bare-fresh` or `-- bare-new`. Read the output too |
| `npm run test:strangers` | What first-time users tripped on: guessed facts, next steps, staying quiet, privacy, blanks and notes, in English, Hindi and Kannada, uses credits. Run it after changing `src/call.ts`, `src/habits.ts`, `src/memory.ts`, `src/plan.ts`, `src/message.ts` or a brief |
| `npm run test:requests` | Whether he answers a request made without his name and leaves other talk alone, uses credits. Add `-- writing` for requests made while writing |
| `npm run test:paper` | What a photo of a letter or notes turns into, uses credits. Add `-- practice` for the pages it was tuned on. Read the output too |
| `npm run test:live` | Four calls against Sarvam: a full one, one from a note, one from prepared work and one where he offers help unasked, uses credits |

Before calling a change done, run `check` and `test`. After changing `src/decide.ts`, also run
`test:quiet`, `test:replies`, `test:kannada`, `test:grumble`, `test:requests`, `test:requests -- writing`, `test:stopping` and `test:stopping:kannada`. After changing `src/call.ts`, `src/memory.ts`, `src/habits.ts`, `src/server.ts` or
`src/sarvam.ts`, also run `test:live` and `test:live:kannada`.
After changing `src/prepare.ts` or its instructions in `src/language.ts`, also run `test:prepare` and `test:prepare:kannada`.
After changing `src/plan.ts` or `dictate` in `src/sarvam.ts`, also run `test:plan` and `test:plan:kannada`.
After changing `src/paper.ts`, `readPage` in `src/sarvam.ts` or `toTasks` in `src/plan.ts`, also run `test:paper` and `test:paper -- practice`.
After changing `src/message.ts`, also run `test:message`, `test:message -- practice`, `-- fresh`, `-- bare`, `-- bare-fresh` and `-- bare-new`.
After changing `src/watch.ts`, also run `test:notice` and `test:notice:kannada`.
After changing `brief`, `opening` or `remind` in `src/language.ts`, also run `test:jambavan` and `test:jambavan:kannada`.

## Where things are

- `src/call.ts`: the rules of a call. No network code.
- `src/decide.ts`: the questions Prism answers, and the cutoffs.
- `src/watch.ts`: noticing. Looks at the last few mutters together, and reads the answer to his offer.
- `src/memory.ts`: writes and checks the note for the next call.
- `src/habits.ts`, `public/habits.js`: what it learns. Keep the check-in list the same in both.
- `src/languages/`: one file for each newer language. `public/words/`: the page's text in each language, with the English line as the key.
  Add new page text to `public/words/english.js` and every language. `quiet-test/speaks.ts <code>` tries one language, uses credits.
- `src/later.ts`: works out when to call from "call me at 4".
- `public/bridge.js`: the reward for a finished task: stones and their names, the places a bridge reaches, and the sound.
- `src/language.ts`: voice, instructions and fixed lines for each language, written in that language.
- `src/cost.ts`: Sarvam prices and the cost of a call.
- `src/limits.ts`: who is calling, and the limits on a shared link.
- `src/booked.ts`, `public/booking.js`: calls people asked for, dodges and the ringing screen.
- `src/prepare.ts`: gets a draft, outline or plan and two small steps ready before the ring.
- `src/plan.ts`, `public/plan.js`: the voice note. The rules sent to Dictate, the check of its answer, and the approval screen.
  `quiet-test/plan.ts` holds made-up voice notes.
- `src/paper.ts`, `public/paper.js`: a photo of a letter or notes. The instructions, the retries and the camera button. `toTasks` in
  `src/plan.ts` drops other people's jobs and any date or amount not on the page. `quiet-test/pages/` holds made-up pages.
- `src/message.ts`, `public/message.js`: his part. Picks the tasks a message can finish, writes it, translates it and back. The page only
  opens WhatsApp or email. Nothing is sent or saved.
- `src/ring.ts`, `public/push.js`, `public/sw.js`: rings a phone. `/ring` is the ringing test page. `.data/` holds the ring keys and
  bookings: never read, print or commit them.
- `.github/`: the free checks on every push to `main` and every pull request, and weekly package updates. `.githooks/pre-commit`: the check before a commit. `SECURITY.md`: how
  to report a problem.
- `Dockerfile`, `.dockerignore`: how it is packed. Only listed files go in, so a new folder the app needs must be added to both.
- `railway.json`: how it runs online. Keep one replica, because limits are counted in memory.
- `src/sarvam.ts`: every request to Sarvam.
- `src/dev.ts`: refreshes the page during `npm run dev`. Off everywhere else.
- `src/server.ts`: serves the page and connects each browser to one call.
- `public/`: the page and its code (`app.js`), the microphone (`mic.js`), the page's language (`words.js`), saved notes (`notes.js`) and habits. Plain JavaScript, no build step.
- `quiet-test/moments.mjs`: made-up test moments. `quiet-test/prepare.ts`: made-up tasks to prepare.
- `public/bear.png`: Jambavan on the ringing screen, in notifications and on the home screen. `public/icon.svg`: his face, for the tab and the start screen.
- `docs/architecture.drawio`: diagrams of what runs where, when it speaks, memory and learning.

## Rules

- Never read, print or commit `.env`. The key stays on the server.
- Do not save or log audio or what people say.
- When unsure, the companion stays quiet. It may prepare a task (a draft, outline or plan), but the
  person decides, finishes and sends. Nothing it prepares may state facts the person did not give.
- It never ends a call without asking first, except when they clearly say the whole task is done, press **All done**, or a later call they asked for is booked. Its name, Jambavan, or a hello always gets an answer.
- It reminds people only of things their own notes say they finished. The code picks the reminder, never the model.
- Write the expected answer for a test moment before running it. Tune only on the practice sets, and
  report misses honestly.
- Use made-up examples only. No real conversations or personal details in tests or docs.
- Tests spend real credits. `.cache/` keeps the made-up speaker's voice, so don't delete it needlessly.
- Kannada lines and test sentences need a Kannada speaker's check. `\w`, `\W` and `\b` do not work on
  Kannada text; use `\p{L}` and `\p{M}` with the `u` flag.
- Make no medical claims.
- TypeScript is strict: no `any`, and only syntax Node can run directly.
- Commit or push only when the owner asks.
- When a change alters what a diagram shows, update `docs/architecture.drawio` in the same change and run
  `node docs/render-diagrams.mjs`. Keep any layout edits the owner made.
- Record a new product decision in `docs/decisions.md`, and keep `docs/details.md` and the README true to what works. The README stays short: test results and details go in `docs/details.md`.
