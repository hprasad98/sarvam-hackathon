# Stay on the line

**An agent that gets the task you keep avoiding ready, then calls you and stays on the line until it's done.**

![A letter becomes a list with due dates, Jambavan calls and gives one small step, and the finished task becomes a stone in your bridge](docs/screens.png)

**[Try it live](https://stay-on-the-line-production.up.railway.app)** · **[Watch the demo](https://x.com/hprasad98/status/2137853111175909523)**

## Works in 11 languages

| | | | |
|---|---|---|---|
| Hindi · हिन्दी | Bengali · বাংলা | Gujarati · ગુજરાતી | Kannada · ಕನ್ನಡ |
| Malayalam · മലയാളം | Marathi · मराठी | Odia · ଓଡ଼ିଆ | Punjabi · ਪੰਜਾਬੀ |
| Tamil · தமிழ் | Telugu · తెలుగు | English | |

Pick one and his voice, his replies and the whole page change to it.

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), Stop Procrastinating track.

## Try it in 2 minutes

Use headphones and allow the microphone.

1. **Give him two jobs.** Tap the microphone, say "I have to tell the owner the kitchen tap is leaking, and I have to wash the
   dishes", then tap stop. He takes the message and leaves you the dishes. Press **Looks good**.
2. **Check his message.** Choose another language under **Send it in**. He translates it, and shows you what it says. Press
   **Not now** to move on without sending it. The task waits under **What I remember**, where he can write it again.
3. **Take the call.** Press **Call me now**. Then say something to somebody else, like "Your tea is on the table." He should stay
   quiet. **Why I spoke or stayed quiet** shows his reason. Press **All done** to finish.

On an Android phone, you can add it to your home screen from Chrome's menu. It then opens like an app.

He only prepares a draft or an outline for a later call. To see one, press **Something new**, type "write a report", choose
**In 5 minutes**, press the big button, and answer when he rings.

## The problem

Starting is the hard part. A to-do app waits for you to open it, and a reminder is easy to swipe away. Most voice
assistants answer everything they hear, so you can't leave one on while you work.

## What Jambavan does for you

He's for anyone who finds it hard to start or stay focused, including people with ADHD. He keeps you company while you work, the
way a friend in the room would. He isn't a treatment, and doesn't give medical advice.

**Why Jambavan?** In the Ramayana, Hanuman forgot how strong he was. Jambavan, the wise old bear, reminded him, and he leapt across
the sea. People who put things off have often done them before. So he opens the call with something you really finished, like "You
finished that once before, so you know the way. Just put on your shoes."

1. **Finds the task.** Type it, say it, or photograph a letter, a bill or your meeting notes. He lists what you have to do,
   with the due dates and amounts printed on the page.
2. **Does his part.** If a task is only a message, he writes it, in the other person's language if you like. You check it and
   send it from your own WhatsApp or email.
3. **Gets yours ready.** Ask him to call later, and he prepares a rough draft, an outline or a short plan, and one small first step.
4. **Calls you.** Put it off and he calls again with an easier step, up to 3 rings a day.
5. **Stays on the line, mostly quiet.** He answers when you ask, checks in now and then, and offers one small step if you sound stuck.
6. **Remembers.** He knows where you stopped, what helps you and what you've finished. Each finished task is a stone in your bridge.

He doesn't send, pay or submit anything. You check the draft, fill in the blanks and finish.

## What's different

**He knows when not to talk.** Sarvam Prism decides, for each thing he hears, whether it was meant for him. If it's less than
70% sure, he stays quiet. He got 27 of 30 made-up moments right. [All the results, including the misses](docs/details.md).

## Seven Sarvam products

| Product | What it does here | Code |
|---|---|---|
| **Prism** | Decides whether to speak, notices when you're stuck, checks drafts and notes | `src/decide.ts`, `src/watch.ts`, `src/memory.ts`, `src/habits.ts`, `src/prepare.ts` |
| **Saaras v4** | Hears you, live | `listen` in `src/sarvam.ts` |
| **Sarvam 105B** | Chooses his words, writes drafts and plans, finds the jobs on a page | `chat` in `src/sarvam.ts` |
| **Bulbul v4 Flash** | Gives him his voice | `speak` in `src/sarvam.ts` |
| **Dictate** | Turns a voice note into a list of tasks | `dictate` in `src/sarvam.ts`, `src/plan.ts` |
| **Document AI** | Reads a photo of a letter or notes | `readPage` in `src/sarvam.ts`, `src/paper.ts` |
| **Translate** | Puts a message in the other person's language, and back in yours to check | `translate` in `src/sarvam.ts`, `src/message.ts` |

![The browser sends speech to our server, which asks Sarvam](docs/diagrams/1-architecture.png)

[More diagrams](docs/architecture.md)

## Run it yourself

You need Node.js 22.18 or newer, a microphone and a [Sarvam API key](https://indus.sarvam.ai/key-management). Headphones
work best.

1. Run `git clone https://github.com/hprasad98/sarvam-hackathon.git` and `cd sarvam-hackathon`.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and add your key.
4. Run `npm start` and open http://localhost:3000.
5. Type a task, choose a language, press **Call me now** and allow the microphone.

`npm test` checks the rules for free. `npm install` also turns on a check that runs before each commit. While changing the code, use `npm run dev`. You can also
[run it with Docker](docs/details.md#run-it-with-docker) or [put it online](docs/details.md#put-it-online-with-railway).

## Privacy

- What you say and photograph goes to Sarvam AI, along with the task and notes he needs. Sarvam may keep a photo for up to 45 days.
- This app saves no audio, transcripts or photos. Your notes stay in your browser.
- The server keeps a booked call, with what was prepared for it, until the ringing is over.

## What isn't proven yet

- All 11 languages work, but English and Kannada have had the most testing. Native speakers still need to check the
  wording in the Indian languages.
- The tests use made-up examples and computer-made voices. Noisy rooms and real handwriting will be harder.
- The live app runs on our own Sarvam credits, so each person gets up to 3 calls a day of 10 minutes each, and everybody shares a
  small daily budget. If it says today's calls are used up, [run it yourself](#run-it-yourself).

[How each part works, and how well](docs/details.md) · [Decisions and plan](docs/decisions.md) · [Security](SECURITY.md)
