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
| `npm run test:quiet`, `npm run test:replies` | Test decisions against Sarvam, uses credits |
| `npm run test:kannada` | The same decisions in Kannada, uses credits |
| `npm run test:live:kannada` | The four calls in Kannada, uses credits |
| `npm run test:jambavan`, `npm run test:jambavan:kannada` | Whether he reminds people only of true wins, uses credits. Read the output too |
| `npm run test:jatayu`, `npm run test:jatayu:kannada` | What Jatayu notices in mutters, uses credits |
| `npm run test:prepare`, `npm run test:prepare:kannada` | What the squirrel prepares, uses credits. Read the output, passing is not enough |
| `npm run test:live` | Four calls against Sarvam: a full one, one from a note, one from prepared work and one Jatayu steps into, uses credits |

Before calling a change done, run `check` and `test`. After changing `src/decide.ts`, also run
`test:quiet`, `test:replies` and `test:kannada`. After changing `src/call.ts`, `src/memory.ts`, `src/habits.ts`, `src/server.ts` or
`src/sarvam.ts`, also run `test:live` and `test:live:kannada`.
After changing `src/prepare.ts` or its instructions in `src/language.ts`, also run `test:prepare` and `test:prepare:kannada`.
After changing `src/watch.ts`, also run `test:jatayu` and `test:jatayu:kannada`.
After changing `brief`, `opening` or `remind` in `src/language.ts`, also run `test:jambavan` and `test:jambavan:kannada`.

## Where things are

- `src/call.ts`: the rules of a call. No network code.
- `src/decide.ts`: the questions Prism answers, and the cutoffs.
- `src/watch.ts`: Jatayu. Looks at the last few mutters together, and reads the answer to his offer.
- `src/memory.ts`: writes and checks the note for the next call.
- `src/habits.ts`, `public/habits.js`: what it learns. Keep the check-in list the same in both.
- `src/language.ts`: voice, instructions and fixed lines for each language, written in that language.
- `src/cost.ts`: Sarvam prices and the cost of a call.
- `src/limits.ts`: who is calling, and the limits on a shared link.
- `src/booked.ts`, `public/booking.js`: calls people asked for, dodges and the ringing screen.
- `src/prepare.ts`: the squirrel. Gets a draft, outline or plan and two small steps ready before the ring.
- `src/ring.ts`, `public/push.js`, `public/sw.js`: rings a phone. `/ring` is the ringing test page. `.data/` holds the ring keys and
  bookings: never read, print or commit them.
- `Dockerfile`, `.dockerignore`: how it is packed. Only listed files go in, so a new folder the app needs must be added to both.
- `railway.json`: how it runs online. Keep one replica, because limits are counted in memory.
- `src/sarvam.ts`: every request to Sarvam.
- `src/dev.ts`: refreshes the page during `npm run dev`. Off everywhere else.
- `src/server.ts`: serves the page and connects each browser to one call.
- `public/`: the page, the microphone code, saved notes and habits. Plain JavaScript, no build step.
- `quiet-test/moments.mjs`: made-up test moments. `quiet-test/prepare.ts`: made-up tasks for the squirrel.
- `docs/architecture.drawio`: diagrams of what runs where, when it speaks, memory and learning.

## Rules

- Never read, print or commit `.env`. The key stays on the server.
- Do not save or log audio or what people say.
- When unsure, the companion stays quiet. It may prepare a task (a draft, outline or plan), but the
  person decides, finishes and sends. Nothing it prepares may state facts the person did not give.
- It never ends a call without asking first. Its name, Jambavan, or a hello always gets an answer.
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
- Record a new product decision in `docs/decisions.md`, and keep the README true to what works.
