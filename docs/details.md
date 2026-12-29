# How each part works, and how well

The short version is in the [README](../README.md). Unless it says otherwise, the test results come from made-up examples.

## Say it instead

Tap the mic beside the task box and say what is on your mind, for up to a minute. Your words show as you speak. Sarvam Dictate turns it into a short
list: up to 6 tasks, each with a small first step, or one task split into a few steps. You can untick, edit or remove
anything. Nothing is saved or started until you press **Looks good**, and then you pick which one he calls about first.
The others wait under **What I remember**. A message you left to him keeps a **Write a message for me** button there until it's done.
He writes a new draft each time, because the message itself is never saved.

The recording goes to Sarvam AI. This app does not save or log the recording, the words or the list, and the approved list
stays in your browser.

Things you say belong together stay together: "I have the coding contest, and I also need to finish checkpoint two" is one task.
On 5 made-up notes in English and 4 in Kannada, spoken by Bulbul, 8 of 9 lists were right on the last run. That time and twice before,
"water the plants" was heard as "what are the plans", which you can see on screen and correct. The rules were tuned on these same notes. A list takes
about a second. The other nine languages are not tried, and steps are still odd at times.

## Photograph it instead

Tap the camera beside the task box, then take a photo of a letter, a bill or your notes from a meeting, or choose one you already have. On a computer, the camera's picture shows on the page. It turns off as soon as the photo is taken. Sarvam Document AI
reads the page and Sarvam 105B lists what you have to do, each with a small first step. You check the list
the same way as a voice note, and he knows the due date when he calls.

- **His messages use the page's own words.** "Tell the plumber the tap is leaking" was once shortened to "Tell the plumber", which lost the reason.
- **Only your jobs.** In meeting notes, jobs with somebody else's name on them are left out.
- **Dates and amounts are copied, never worked out.** One that isn't printed on the page is dropped.
- **Privacy.** The photo goes to Sarvam AI, which may keep it for up to 45 days. Don't send IDs, medical papers or
  confidential notes. This app doesn't save or log the photo or its words.

On 6 tries with 4 made-up pages it had never seen, in 5 languages, all 6 lists were right. On the 14 pages used for
tuning, 16 of 19 tries were on 27 December: a day was left out of one Kannada list, and a dentist's letter was split into two tasks, "call" and "pay at the desk". A later run the same day got 5 of 6 and 17 of 19: a warranty letter also became two tasks. No date, amount or
job was made up in those tries. The handwritten test pages use handwriting fonts. One real handwritten list of five lines was read correctly on a phone. A
page takes 1 to 3 seconds and costs about ₹0.50. Each person gets 5 a day.

## His part, your part

After a voice note or a photo, the list has two halves. **My part** is what a written message can finish, such as telling the owner about
a leaking tap. **Your part** is everything else, and he stays on the line for that. You can move a task to the other half.

For a task you type, press **Write a message for me** under the box. It shows for anything you type, because checking whether a message
fits would send your words to Sarvam before you pressed anything. So it also shows for "wash the dishes", where a message makes no sense.
In Hindi and Kannada, "thank my grandmother" can come out talking about her instead of to her. Check it before you send it.

1. Sarvam 105B writes the message in your language, from the task and what you said about it.
2. You check it and change anything. A blank, ___, marks what you never told him, and nothing can be sent while one is left.
3. Pick another language and Sarvam Translate converts it. Below it, **What it says** is that text translated back into yours.
4. WhatsApp or email opens with the message filled in. You choose the person and send it. **I've sent it** finishes the task.

- **He never sends anything.** He has no access to your accounts or contacts, and the message isn't saved.
- **Made-up details are blocked, but not all of them.** Prism checks each draft and rejects one that adds a fact or mentions another task. If you
  only said who to write to, such as "tell the owner", you get a greeting and a blank.
- **Read "What it says".** Prism blocks a translation with a changed day, number or meaning, but it can miss a wrong word. In one
  test a Kannada message about a leaking tap came out as "a leak in the kitchen".

On 14 made-up tasks not used for tuning, in English, Kannada and Hindi, he sorted all 14 correctly. Of 6 messages he had not seen, 5 were
right the first time: one left out "Monday". After fixing that, 6 of 6 new ones were right, in three languages and translated into six others.
Later, "tell the owner" with no details came back as a leaking tap nobody had mentioned. After that fix, 17 of 18 such cases passed on the last run; one asked whether a bus pass "has been processed". In 12 more drafts for
tasks with no details, one still added a word ("today", in Hindi) and two were too doubtful to show. So read each message before you send it.
The translations were checked only by their "What it says" line. Native speakers have not checked them yet.

Three AI agents also tried the app as strangers, with no instructions. One managed alone and two needed a little help. They led to these
changes: his last words stay on screen, **Done** became **I did it**, and the call ends even if the phone never reports that the sound stopped.
That is not a test with real people.

Each person can have 20 messages written or translated a day. Translating a 100-character message and back costs about ₹0.40.

## How a call works

1. The browser sends audio only while someone is speaking.
2. Saaras turns the speech into text.
3. Prism decides: stay quiet, speak or finish.
4. If it should speak, Sarvam 105B writes one or two short sentences and Bulbul says them.
5. If it stays quiet, Prism also looks at your last few mutters together (see below).
6. The screen lists what it heard and why it spoke or stayed quiet.

In scripted calls with computer-made speech, replies mostly began 1 to 2 seconds after the speaker
stopped.

Say "Jambavan" or "hello" and he always answers. He never hangs up without asking first,
unless you say the whole task is done, press **All done**, or ask him to call you back later. Hanging up keeps the task for next time.

If you say a step he just asked for is done, he gives you the next one. A real call ended too early here: he asked for one pile, heard "I have
done the pile up" and said bye. Now he's told which step he last asked for, and all 41 made-up lines in `npm run test:done` came out right.

### A second round of strangers

On 27 December three more AI agents played first-time users: a busy parent, a shopkeeper who uses Hindi, and somebody who gives up easily. They
aren't real people. Two managed the call alone and one needed a little help. They led to these changes:

- **He doesn't guess exact facts.** He had taught a wrong guitar chord as if he was sure. Now he says he won't guess and sends you to a video, book or label.
- **He gives the next step** when you finish one. Before, he often only praised.
- **He stays out of talk with somebody else** right after he has spoken. He had answered a shopkeeper telling a customer a price.
- **"The shelf needs sorting" stays one task.** It had become "the shelf", with "needs sorting" as its step, so he opened with nonsense.
- **No blank in a message** when you've said enough, and the screen says how to get rid of one.
- **The note never keeps only the time to call back.**
- **The cost of a call is off the screen.** It worried people who weren't paying.

A third round, with six simulated users, is in [simulated-users.md](simulated-users.md).

`npm run test:strangers` checks these with made-up cases in English, Hindi and Kannada. The first run got 21 of 23. Later runs led to three more
fixes and then got 23 of 23, but by then the cases were no longer new to it. With the third round's cases added it gets 61 of 62. The miss is a
short plain fact, read out right after he asked for one, taken as a finished step.

A voice note can lose a task now and then: "reply to my landlord, and water the plants" came back without the plants in 2 test runs out of 2, then
it and two similar notes came back whole in the next 10 tries with the same rules. The list is always shown for approval first.

While filming the demo, "the dishes are piling up" was filed under the message to the owner. A complaint like that is now its own task. He also
answered "No, the blue towel is in the other room. Go and look there", said to somebody else just after he spoke. That one isn't fixed: it sounds too
much like an answer to him, and staying quiet there would also ignore people who need him.

Speech near the microphone goes to Sarvam AI. This app saves no audio or transcripts.

## One bear, start to finish

Jambavan owns the task you give him until it's done. He gets it ready, rings you, stays on the call and notices when
you're stuck. If you stop before it's done, he asks when to call you back: in 10 minutes, in an hour, tomorrow or at a
time you pick. Then he gets a first step ready from what's left, and rings. If you say it's done, he remembers the win.

If the server doesn't answer a booking within 15 seconds, the page says so, takes it back and lets you try again. Finish a task and its
waiting call is cancelled, even one still being booked. With no network at all he may still ring.

Finish something you do regularly, like practising guitar, and he asks “Same time tomorrow?” if no call is booked.
Tap “Yes, call me” to book one call for the same task, 24 hours after this call started.
Nothing repeats on its own. He skips the question for one-off jobs or if Prism is unsure or late.

On 16 made-up endings, 10 in English and 6 in Kannada, he told "done" from "stopping for now" every time.

## Asking him to ring you

Type a task, choose when (now, 5 or 10 minutes, an hour, tomorrow or another time), and press the big button, which says what it will do. At that time it sends a notification, and the page shows a
ringing screen. You can answer, or ask for 10 more minutes. Each time you put it off, the first step gets easier.
After 3 rings it stops for the day, and the task stays under **What I remember**.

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
| You grumble, such as "this is so annoying" | He offers one small step or stays quiet. No advice until you say yes |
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

### Asking without his name

"Can you give me the first line?" used to sound like part of the letter being written, so he stayed quiet. Results on made-up
lines not used for tuning, in English and Kannada:

| Lines | Before | Now |
|---|---|---|
| Asking for help while writing, the hardest kind | 4 of 13 | 9 of 13 |
| Everyday requests and other talk | 26 of 28 | 26 of 28 |

Still wrong: a question written to somebody else, such as "can you send me a photo of the box?", can get an answer. It did before too.

Also wrong: some questions to somebody in the room. While filming the demo on 29 December we tried ten made-up lines, such as
"How much pepper, Ajji?". In English he stayed quiet for all six. In Kannada he would have answered two of the four, at 72% against
the 70% cutoff. In a separate English call he said "I'm here" after "Tomatoes first, then the tamarind", which was meant for somebody else.

### Grumbling

On 24 made-up lines he had not seen, 16 in English and 8 in Kannada, he was right on 23 and never gave advice nobody asked for.
The miss: "can you give me the first line?" sounded to him like part of the letter being written.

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
| `npm run test:message` | Checks which tasks he offers to write, and the messages. Add `-- practice` or `-- fresh`, and read the output | Yes |
| `npm run test:strangers` | Checks what first-time users tripped on | Yes |
| `npm run test:requests` | Checks that he answers a request made without his name. Add `-- writing` for the hardest kind | Yes |
| `npm run test:grumble` | Checks that he asks before giving advice when someone only grumbles | Yes |
| `npm run test:paper` | Turns made-up letters and notes into task lists and prints them to read. Add `-- practice` for the pages it was tuned on | Yes |
| `npm run test:live` | Makes four calls to Sarvam, including one where he offers help unasked | Yes |
