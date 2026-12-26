# Stay on the line

A voice companion that stays on a call while you work, and mostly keeps quiet.

You name a task you keep avoiding. It helps you start, then stays with you. It speaks when you are
stuck, when you ask it something, or when you are done. It never does the task for you.

Being built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon),
Stop Procrastinating track.

The goal is a companion that learns how you procrastinate and gets better at getting you unstuck.
See [decisions and plan](docs/decisions.md) and the [diagrams](docs/architecture.md).

**Status, 26 December 2026:** the first full voice call works in English, on your own computer. There
is no public link yet. It remembers where you stopped and adjusts how it helps you.

## Start a call

You need Node.js 22.18 or newer, a microphone and a
[Sarvam API key](https://indus.sarvam.ai/key-management). Headphones work best.

1. Run `npm install`.
2. Copy `.env.example` to `.env` and add your key.
3. Run `npm start` and open http://localhost:3000.
4. Type a task, press **Call** and allow the microphone.

Say "Tara" or "hello" and it always answers. It never hangs up without asking first.

## How a call works

1. The browser sends audio only while someone is speaking.
2. Saaras turns the speech into text.
3. Prism decides: stay quiet, speak or finish.
4. If it should speak, Sarvam 105B writes one or two short sentences and Bulbul says them.
5. The screen lists what it heard and why it spoke or stayed quiet.

In one scripted call with computer-made speech, replies began 1.0 to 1.4 seconds after the speaker
stopped.

Speech near the microphone goes to Sarvam AI. This app saves no audio or transcripts.

## Picking up where you stopped

When a call ends, Sarvam 105B writes a short note: what you finished and what is left. The next call
about the same task starts from there. Prism first checks that you really said you finished it, and
drops the claim if not.

Notes stay in your browser, where you can edit or delete them. The server keeps none. The note is sent
to Sarvam again when you pick a task up.

## Learning what works for you

It makes small changes and tells you why, out loud when you ask for more or less company. You can undo or change them.

| It notices | It changes |
|---|---|
| You say "too much" or "check on me more", or tap it | How often it checks in, one step at a time from 3 to 20 minutes |
| You ignored two or more check-ins | It checks in less often |
| You got stuck at about the same time in three calls | It checks in just before that point |
| What you say helped most | Tiny steps, talking it through, or quiet company |

This is kept in your browser. It changes settings and instructions, not the AI model.

## Knowing when not to talk

Most voice assistants answer whatever they hear. This one first asks Sarvam Prism whether the words
were meant for it. If Prism is less than 70% sure, it stays quiet.

Result on 30 made-up moments, such as muttering, phone calls, being stuck and finishing:

| Measure | Result |
|---|---|
| Right decision | 27 of 30 |
| Spoke when it should have stayed quiet | 2 |
| Stayed quiet when it should have spoken | 1 |
| Typical time per decision | 62 ms |

The 70% bar was chosen on 12 separate practice moments. The test uses short, typed English
sentences, so real speech in a noisy room will be harder.

### Staying in the conversation

In the first real call, it helped and then ignored the person's answer. So for 45 seconds after it
speaks, Prism gets a second question: is the person describing their situation, or just agreeing,
muttering or talking to someone else?

On 26 more made-up moments it got 25 right, with 1 needless interruption. Without the second
question it gets 24 right, so on these the gain is small. The sentence it ignored in the real call
now gets an answer.

## Tests

| Command | What it does | Uses credits |
|---|---|---|
| `npm test` | Checks the call rules with stand-ins | No |
| `npm run check` | Checks the TypeScript types | No |
| `npm run test:quiet` | Runs the 30 moments | Yes |
| `npm run test:replies` | Runs the 26 follow-up moments | Yes |
| `npm run test:live` | Makes two calls to Sarvam, the second from a note | Yes |

## Sarvam products

| Product | Used for | Code |
|---|---|---|
| Sarvam Prism | Deciding whether to speak, checking notes, noticing feedback | `src/decide.ts`, `src/memory.ts`, `src/habits.ts` |
| Saaras v4 | Hearing you, live | `listen` in `src/sarvam.ts` |
| Sarvam 105B | Choosing what to say, writing notes | `chat` in `src/sarvam.ts` |
| Bulbul v4 Flash | Speaking | `speak` in `src/sarvam.ts` |
