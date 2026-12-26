# Stay on the line

A voice companion that stays on a call while you work, and mostly keeps quiet.

You name a task you keep avoiding. It helps you start, then stays with you. It speaks when you are
stuck, when you ask it something, or when you are done. It can get a task ready for you, but you
decide, finish and send.

Being built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon),
Stop Procrastinating track.

The goal is a companion that learns how you procrastinate and gets better at getting you unstuck.
See [decisions and plan](docs/decisions.md) and the [diagrams](docs/architecture.md).

**Speaks 11 languages:** Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu and English.
The voice, the replies and the page all change. [More on languages](#eleven-languages).

**Status, 26 December 2026:** live, with full voice calls, voice notes and photos of letters or notes. English and Kannada
are tested most. Native speakers still need to check the wording in the Indian languages.

**Try it: [stay-on-the-line-production.up.railway.app](https://stay-on-the-line-production.up.railway.app)** (3 calls a day, 10 minutes each).
It remembers where you stopped and adjusts how it helps you.

## Start a call

You need Node.js 22.18 or newer, a microphone and a
[Sarvam API key](https://indus.sarvam.ai/key-management). Headphones work best.

1. Run `npm install`.
2. Copy `.env.example` to `.env` and add your key.
3. Run `npm start` and open http://localhost:3000.
4. Type a task (or say it, see below), choose a language, press **Call me now** and allow the microphone.

While changing the code, run `npm run dev` instead. It restarts the server and refreshes the page when you save a file.

Say "Jambavan" or "hello" and he always answers. He never hangs up without asking first,
unless you say the whole task is done, press Done, or ask him to call you back later. Hanging up keeps the task for next time.

## Say it instead

Tap the mic beside the task box and say what is on your mind, for up to a minute. Your words show as you speak. Sarvam Dictate turns it into a short
list: up to 6 tasks, each with a small first step, or one task split into a few steps. You can untick, edit or remove
anything. Nothing is saved or started until you press **Looks good**, and then you pick which one he calls about first.
The others wait under **What I remember**.

The recording goes to Sarvam AI. This app does not save or log the recording, the words or the list, and the approved list
stays in your browser.

Things you say belong together stay together: "I have the coding contest, and I also need to finish checkpoint two" is one task.
On 5 made-up notes in English and 4 in Kannada, spoken by Bulbul, all 9 lists were right on the last run. Twice before,
"water the plants" was heard as "what are the plans", which you can see on screen and correct. The rules were tuned on these same notes. A list takes
about a second. The other nine languages are not tried, and steps are still odd at times.

## Photograph it instead

Tap the camera beside the task box and take a photo of a letter, a bill or your notes from a meeting. Sarvam Document AI
reads the page and Sarvam 105B lists what you have to do, each with a small first step. You check the list
the same way as a voice note, and he knows the due date when he calls.

- **Only your jobs.** In meeting notes, jobs with somebody else's name on them are left out.
- **Dates and amounts are copied, never worked out.** One that isn't printed on the page is dropped.
- **Privacy.** The photo goes to Sarvam AI, which may keep it for up to 45 days. Don't send IDs, medical papers or
  confidential notes. This app doesn't save or log the photo or its words.

On 6 tries with 4 made-up pages it had never seen, in 5 languages, all 6 lists were right. On the 14 pages used for
tuning, 17 of 19 tries were: a dentist's letter was split into two tasks, "call" and "pay at the desk". No date, amount or
job was made up in those 25 tries. The handwritten pages used handwriting fonts, so real handwriting is not tested yet. A
page takes 1 to 3 seconds and costs about ₹0.50. Each person gets 5 a day.

## How a call works

1. The browser sends audio only while someone is speaking.
2. Saaras turns the speech into text.
3. Prism decides: stay quiet, speak or finish.
4. If it should speak, Sarvam 105B writes one or two short sentences and Bulbul says them.
5. If it stays quiet, Prism also looks at your last few mutters together (see below).
6. The screen lists what it heard and why it spoke or stayed quiet.

In scripted calls with computer-made speech, replies mostly began 1 to 2 seconds after the speaker
stopped.

Speech near the microphone goes to Sarvam AI. This app saves no audio or transcripts.

## One bear, start to finish

Jambavan owns the task you give him until it's done. He gets it ready, rings you, stays on the call and notices when
you're stuck. If you stop before it's done, he asks when to call you back: in 10 minutes, in an hour, tomorrow or at a
time you pick. Then he gets a first step ready from what's left, and rings. If you say it's done, he remembers the win.

On 16 made-up endings, 10 in English and 6 in Kannada, he told "done" from "stopping for now" every time.

## Asking him to ring you

Type a task, press **Call me later**, pick a time and press **Set**. At that time it sends a notification, and the page shows a
ringing screen. You can answer, or ask for 10 more minutes. Each time you put it off, the first step gets easier.
After 3 rings it stops for the day.

While you wait, he gets the task ready:

- For writing, a rough draft or outline. Blanks (`___`) mark what only you know.
- For hands-on work, a short plan.
- A first step for the first ring, and a smaller one for the second.

The draft is on the screen during the call and after it, with a Copy button. It is not saved, so copy it if you want
to keep it. If Prism thinks a draft makes something up, you get only the first step. It never sends anything.

The task, and what was left when he calls back, go to Sarvam AI to be prepared. The server keeps the task, what was prepared, the time, language and notification address in a small file until you answer or cancel, or
the ringing is over. If you don't allow notifications, it rings only while the page is open. On 26 December all 5
test rings reached one locked phone. `/ring` is a page for testing yours.

## Jambavan, the voice on the call

In the Ramayana, the old bear Jambavan reminds Hanuman of a strength he had forgotten. Here he reminds you of something
you really finished before: as a new task starts (a task you left halfway skips this), and once if you get
stuck. Your browser picks up to two reminders from your notes, this same task first. If there is nothing true to say, he says nothing about it.

On 14 made-up situations he had not seen, each tried at the start and at a hard moment, with and without a win:

| | Right | Made-up wins |
|---|---|---|
| English | 31 of 32 | 0 |
| Kannada | 24 of 24 | 0 |

He is also the call screen: a big black bear with the text on his chest. He tilts his head when he hears you and opens his
mouth when he talks. When he stays quiet, only his closed eyes and white beard are left in the dark.

Prism did the scoring. Reading the Kannada replies found one it missed: a true reminder with an untrue detail added.

## Noticing when you don't ask

One mutter says little, so he looks at the last few together:

| What he hears | What happens |
|---|---|
| The same thing keeps going wrong, or you're getting frustrated | In your next pause, he offers one small step |
| You've turned to your phone, a video or a nap | He checks in sooner, after 2 to 8 minutes |
| You're working, counting, reading or talking to someone | Nothing |

He offers at most twice a call, at least 5 minutes apart, and stops if you say it's too much. When he isn't sure, he stays quiet.
The screen says what he noticed.

On made-up mutters he had not seen:

| | Right | Needless offers |
|---|---|---|
| English | 24 of 24 | 0 |
| Kannada | 12 of 12 | 0 |

They were written by the same hand as the app, so real muttering will be harder. After an offer, he can mistake words said to
somebody else for a yes. That costs one extra reply.

## Picking up where you stopped

When a call ends, Sarvam 105B writes a short note: what you finished and what is left. The next call
about the same task starts from there. Prism first checks that you really said you finished it, and
drops the claim if not.

Notes stay in your browser, where you can edit or delete them. The server keeps none. The note is sent
to Sarvam again when you pick a task up.

## Changing task

If you say you are doing something else now, the call follows you: the title, the help and the note all
move to the new task.

## Learning what works for you

It makes small changes and tells you why, out loud when you ask for more or less company. You can undo or change them.

| It notices | It changes |
|---|---|
| You say "too much" or "check on me more", or tap it | How often it checks in, one step at a time from 3 to 20 minutes |
| You ignored two or more check-ins | It checks in less often |
| You got stuck at about the same time in three calls | It checks in just before that point |
| What you say helped most | Tiny steps, talking it through, or quiet company |

This is kept in your browser. It changes settings and instructions, not the AI model.

## What a call costs

The end screen shows roughly how many rupees of Sarvam credits the call used. Listening and speaking are
most of it; the language model is a tiny part. So the app saves by:

- sending audio only while somebody is speaking
- staying quiet unless it is needed, and keeping replies under 18 words
- paying once for the sound of lines that never change, such as "Are we done?"

Prices are in `src/cost.ts`, checked on 26 December 2026.

## Limits on a shared link

A shared link spends the owner's credits, so visitors have limits. When one is reached, the page says so.

| Setting | Usual | What it limits |
|---|---|---|
| `CALL_MINUTES` | 10 | How long one call can last |
| `CALLS_PER_PERSON` | 3 | Calls a day from one internet address |
| `RUPEES_PER_DAY` | 20 | Sarvam credits a day, for everybody together |
| `CALLS_AT_ONCE` | 3 | Calls at the same time |

Each address can also sort 10 voice notes and 5 photos a day, which count towards `RUPEES_PER_DAY`. A photo costs about ₹0.50. A voice note costs ₹0.50 a minute.

Days change at midnight in India. On your own computer, at `localhost`, calls can last 45 minutes and are
not counted. The counts are kept in memory, so restarting the app clears them. People who share an
internet connection share the calls too.

## Run it with Docker

```sh
docker build -t stay-on-the-line .
docker run --rm --env-file .env -p 127.0.0.1:3000:3000 -v stay-on-the-line:/data stay-on-the-line
```

Then open http://localhost:3000. The volume keeps booked rings and the ring keys. Your key is passed in when it runs and is never in
the image. Inside Docker the app can't tell that you are the owner, so the daily limits count for you too.

## Put it online with Railway

Railway builds the `Dockerfile`. `railway.json` holds the settings: one copy of the app, in Singapore. Keep it at one, because the limits are
counted inside the app.

1. In Railway, create a project from this GitHub repo.
2. Add the variable `SARVAM_API_KEY` there. Never put the key in the repo.
3. Add a volume at `/data`, and the variables `DATA_DIR=/data` and `RAILWAY_RUN_UID=0`, so the app may write to it.
   Without the volume, every update forgets the booked rings.
4. Under **Settings > Networking**, generate a domain.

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

### Eleven languages

English, Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. Choosing one changes his
speech, what he listens for and all the text on the page. Each has its own instructions, written in that language, so replies
are not translated English.

- **Not checked by native speakers.** Only a short script (`node --env-file=.env quiet-test/speaks.ts hi`) has tried the nine new ones.
- **Prepared drafts are the weakest part** in the new languages. Some lines are stiff or odd.
- The tests of when to speak were done in English and Kannada only.

### In Kannada

The same questions got 19 of 20 made-up Kannada moments right, with no needless interruptions and 1
missed. The sentences and the companion's fixed Kannada lines have not been reviewed by a Kannada
speaker yet.

### Staying in the conversation

In the first real call, it helped and then ignored the person's answer. So for 45 seconds after it
speaks, Prism gets a second question: is the person describing their situation, or just agreeing,
muttering or talking to someone else?

On 26 more made-up moments it got 25 right, with 1 needless interruption. The sentence it ignored in
the real call now gets an answer.

### Getting a task ready

20 made-up English tasks and 10 in Kannada, all new to it. The script checks the form: the right kind of help, short
steps and enough lines. All 30 passed. Then Claude, which wrote the code, read them, and that found more:

- **English:** 17 of 20 fit the task. The blog post, job interview and weekly menu outlines were too thin or messy.
  No draft made up a fact, but two first steps assumed something: a yogurt in the fridge and a spare tube in a bag.
- **Kannada:** "arrange the bookshelf" became drilling a shelf into the wall. A Kannada speaker has not checked the rest.

It usually takes 1 to 2 seconds and costs about ₹0.01.

## Tests

| Command | What it does | Uses credits |
|---|---|---|
| `npm test` | Checks the call rules with stand-ins | No |
| `npm run test:kannada`, `npm run test:live:kannada` | The Kannada moments, and four calls in Kannada | Yes |
| `npm run check` | Checks the TypeScript types | No |
| `npm run test:quiet` | Runs the 30 moments | Yes |
| `npm run test:replies` | Runs the 26 follow-up moments | Yes |
| `npm run test:jambavan`, `npm run test:jambavan:kannada` | Checks that he reminds people only of true wins | Yes |
| `npm run test:notice`, `npm run test:notice:kannada` | Checks what he notices in made-up mutters | Yes |
| `npm run test:stopping`, `npm run test:stopping:kannada` | Checks that he can tell "done" from "stopping for now" | Yes |
| `npm run test:prepare`, `npm run test:prepare:kannada` | Gets the made-up tasks ready and prints them to read | Yes |
| `npm run test:plan`, `npm run test:plan:kannada` | Turns made-up voice notes into task lists and prints them to read | Yes |
| `npm run test:live` | Makes four calls to Sarvam, including one where he offers help unasked | Yes |

## Sarvam products

| Product | Used for | Code |
|---|---|---|
| Sarvam Prism | Deciding whether to speak, checking notes and drafts, noticing feedback | `src/decide.ts`, `src/watch.ts`, `src/memory.ts`, `src/habits.ts`, `src/prepare.ts` |
| Sarvam Document AI | Reading a photo of a letter or notes | `readPage` in `src/sarvam.ts`, `src/paper.ts` |
| Sarvam Dictate | Turning a voice note into a list of tasks | `dictate` in `src/sarvam.ts`, `src/plan.ts` |
| Saaras v4 | Hearing you, live | `listen` in `src/sarvam.ts` |
| Sarvam 105B | Choosing what to say, writing notes, drafts and plans | `chat` in `src/sarvam.ts` |
| Bulbul v4 Flash | Speaking | `speak` in `src/sarvam.ts` |
