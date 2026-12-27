# Simulated users

27 December 2026. Six AI agents each played somebody using the app for the first time. They aren't real people, and this doesn't replace a test with
real people. It is a cheap way to find what goes wrong before somebody real hits it.

## How it worked

- Each got one sentence: "This is an app I made. Use it for something you have been putting off." They were told not to read the code or the docs.
- Each had its own browser and a pretend microphone, so nobody heard anybody else. They spoke through Sarvam's own voices.
- They used a copy of the app on one computer, not the live link. Everything they said was made up.

## Who they were

| Simulated user | Played by | Putting off | Without help? |
|---|---|---|---|
| Student, 20 | Codex (Astra) | An essay due tomorrow | Yes |
| Overwhelmed freelancer, 35 | Antigravity | Six jobs at once | With a little help |
| Not confident with apps, 61, Kannada | Codex (Terra) | A cupboard, and a wrong electricity bill | With a little help |
| Has an unused gym membership, 24, Telugu | GitHub Copilot | The first day at the gym | With a little help |
| Works from home, gets interrupted, 30 | Claude Haiku | A pile of laundry | Yes |
| Careful accountant, 50 | Kiro | Last year's receipts | With a little help |

## What worked

- Six jobs said in one breath became a list, without the finished one and the flatmate's.
- He followed the freelancer to another job in the middle of a call.
- He wouldn't guess a tax deadline or an email address, and said where to look.
- He stayed out of the talk at the door, and remembered "half the pile is left" for the second call.
- The Kannada message to the electricity office made nothing up. The Telugu page was easy to follow.

## What went wrong, and what changed

| What happened | Who hit it | Now |
|---|---|---|
| **I did it** was pressed after one small step, and he said bye | Accountant | The button says **All done** |
| Asked about their voice, he said nothing is kept | Accountant | He says it goes to Sarvam AI, no recordings are saved, and a short note stays in the browser |
| Reading a sentence out loud counted as a finished step, so he talked over it | Student | He stays quiet while somebody reads or dictates. In made-up cases he got 13 of 14 right: a short plain fact can still pass for a finished step |
| "Only talk when I ask" just moved his check-in from 8 to 12 minutes | Student | He stays quiet until called, for the rest of that call |
| "There's still work, let's stop now" got another job to do | Kannada speaker | He asks once whether to stop, then lets them go |
| A call-back stayed booked after the laundry was finished | Works from home | It is cancelled with the task |
| He read a blank out loud: "the line marked ___" | Freelancer | Blanks are never spoken |
| A reply to an email he hadn't seen came out as nonsense | Freelancer | He leaves a greeting and a blank to fill in |
| He offered to send an invoice, which needs a file | Freelancer | That stays with the person |
| "Write a message for me" was shown under a cupboard | Kannada speaker | It shows only where a message could fit |

## Smaller things, fixed after that

| What happened | Now |
|---|---|
| The first day at the gym got no useful answer | He says he leaves that to the trainer or the staff, and makes asking them the next step. He gives no workouts |
| "I have to stop" was met with "Nice work. Are we done?" | He asks "Shall we stop here for now?" He still asks once, so that he never hangs up by mistake |
| With notifications off, a call-back rings only while the page is open, and that was easy to miss | The warning is bold, on its own line, and says to keep the page open. The limit itself is still there |
| Stones and pebbles weren't explained | The first stone and the pebble each say what they are |
| "Too much" was unclear | The question is "How often should I check on you?", with less often, same as now and more often |
| The end screen had no way to the notes | It has a "See what I remember" button |
| A second call could start with the first step again | He is told to give a step after what is already done |

## After the fixes

A code review and one more simulated user, both AI, went over the fixes. They found nine more things, and eight are fixed. The main ones:

- "Only talk when I ask" could be broken by an ordinary remark.
- "I have to stop now" was missed once, right after a finished step.
- A call-back could be cancelled when a call was refused, or kept when the same task was finished under slightly different words.

**Still open:** on a second call he once guessed a detail ("gather just the spoons") that nobody had mentioned.

## About the test itself

- Kiro's first try got stuck, because it wrote new actions before the last one was done. The result above is from its second try. It loads this
  project's notes by itself, so it may have known more than a stranger would.
- The page jumped back to the start for two of them. That was the development server refreshing itself. The live app doesn't do it.
- Kannada, Telugu and Hindi wording still needs native speakers.

`npm run test:strangers` repeats most of these moments with made-up cases, and `npm run test:done` the ones about stopping.
