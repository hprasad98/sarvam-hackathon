# Stay on the line: guide for coding agents

A voice companion that stays on a call while someone works, and mostly keeps quiet. Read
[README.md](README.md) for what works today and [docs/decisions.md](docs/decisions.md) for why.

## Commands

| Command | Use |
|---|---|
| `npm start` | Run at http://localhost:3000 |
| `npm run check` | Check types |
| `npm test` | Check the call rules, free |
| `npm run test:quiet`, `npm run test:replies` | Test decisions against Sarvam, uses credits |
| `npm run test:live` | Two calls against Sarvam, the second from a note, uses credits |

Before calling a change done, run `check` and `test`. After changing `src/decide.ts`, also run
`test:quiet` and `test:replies`. After changing `src/call.ts`, `src/memory.ts`, `src/habits.ts`, `src/server.ts` or
`src/sarvam.ts`, also run `test:live`.

## Where things are

- `src/call.ts`: the rules of a call. No network code.
- `src/decide.ts`: the questions Prism answers, and the cutoffs.
- `src/memory.ts`: writes and checks the note for the next call.
- `src/habits.ts`, `public/habits.js`: what it learns. Keep the check-in list the same in both.
- `src/sarvam.ts`: every request to Sarvam.
- `src/server.ts`: serves the page and connects each browser to one call.
- `public/`: the page, the microphone code, saved notes and habits. Plain JavaScript, no build step.
- `quiet-test/moments.mjs`: made-up test moments.
- `docs/architecture.drawio`: diagrams of what runs where, when it speaks, memory and learning.

## Rules

- Never read, print or commit `.env`. The key stays on the server.
- Do not save or log audio or what people say.
- When unsure, the companion stays quiet. It never does the task for the person.
- It never ends a call without asking first. Its name or a hello always gets an answer.
- Write the expected answer for a test moment before running it. Tune only on the practice sets, and
  report misses honestly.
- Use made-up examples only. No real conversations or personal details in tests or docs.
- Make no medical claims.
- TypeScript is strict: no `any`, and only syntax Node can run directly.
- Commit or push only when the owner asks.
- When a change alters what a diagram shows, update `docs/architecture.drawio` in the same change and run
  `node docs/render-diagrams.mjs`. Keep any layout edits the owner made.
- Record a new product decision in `docs/decisions.md`, and keep the README true to what works.
