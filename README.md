# Stay on the line

A voice companion that stays on a call while you work, and mostly keeps quiet.

You name a task you keep avoiding. It helps you start, then stays with you. It speaks when you are
stuck, when you ask it something, or when you are done. It never does the task for you.

Being built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon),
Stop Procrastinating track.

**Status, 25 December 2026:** the part that decides when to talk works on typed text. There is no
voice call yet.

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

## Run the test

You need Node.js 20.6 or newer and a [Sarvam API key](https://indus.sarvam.ai/key-management).

1. Copy `.env.example` to `.env` and add your key.
2. Run the practice set: `node --env-file=.env quiet-test/run.mjs practice`
3. Run the real set: `node --env-file=.env quiet-test/run.mjs real`

## Sarvam products

| Product | Used for | Status |
|---|---|---|
| Sarvam Prism | Deciding whether to speak | Working |
| Saaras | Hearing you | Planned |
| Sarvam 105B | Choosing what to say | Planned |
| Bulbul | Speaking | Planned |
