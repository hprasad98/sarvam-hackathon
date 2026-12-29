# Decisions

Newest first. Update this when a decision changes.

## Goal

A companion that stays with you while you work, learns how you procrastinate, and gets better at
getting you unstuck.

## 26 December 2026

- **Memory and learning are part of the main goal.** It remembers where you stopped and adjusts how
  it helps.
- **Learning is a few small, explained changes, not a hidden score.** One step per call, always with a
  reason, and always possible to undo. What someone tells it beats what it guesses.
- **A stuck point needs three similar calls** before it acts on it, so one bad day is not a pattern.
- **What is left comes from the person's own words first.** The note writer kept recording its own
  suggestion instead.
- **Prism checks every "finished" claim in a note.** The writer sometimes recorded a suggestion as
  done after the person only said "okay".
- **One note per task, kept in the browser.** The person can edit or delete it. The server keeps none.
- **Body doubling is the main inspiration:** working alongside someone makes it easier to start and
  keep going. In a [small study of 18 adults with ADHD](https://arxiv.org/abs/2509.12153), human and
  AI company both improved efficiency and attention on a virtual reality task. It supports the idea
  but does not show that this app works.
- **It is for anyone who procrastinates.** It never asks about a diagnosis and makes no medical
  claims.

## 25 December 2026

- **Build a companion, not another agent that does the work.** It gives one small step and stays.
- **Prism decides whether to speak before anything else happens.** Below 70% sure, it stays quiet.
- **For 45 seconds after it speaks, a second question checks for an answer.** In the first real call
  it ignored the person's reply, because each sentence was judged alone.
- **Its name or a hello always gets an answer.** A real caller said hello twice and was ignored.
- **It asks "Are we done?" and never hangs up on its own judgement.** In testing, Prism took "okay
  bye", said to somebody else, as the end of the task.
- **A plain timer handles long silence:** a check-in after 8 minutes at first, then 3 to 20 as it learns.
- **The screen shows why it spoke or stayed quiet.**
- **The server saves no audio or transcripts.** What it learns will live in the person's browser,
  where they can see, edit and delete it.
- **English first, then Kannada,** because the owner can check it. Other languages only when someone who
  speaks them can check the result. Prism's questions stay in English for both.
- **Kannada is casual, like a close friend,** not polite or textbook. Voice: chaitra. Chosen by the owner.
- **It follows a change of task.** Someone who said they were making breakfast kept being sent back to the
  desk. Prism now checks for a new task, and the call moves to it.
- **No sample replies in the instructions.** Sarvam 105B copied them into unrelated answers.
- **Each language has its own instructions, written in that language.** English instructions gave Kannada
  that read like a word-for-word translation.
- **Save on voice, not tokens.** Measured on 26 December: a spoken reply costs far more than the tokens
  behind it. So replies are shorter and fixed lines are reused, instead of summarising the conversation.
- **"Too much" and "not enough" always get an answer,** even when the main question would stay quiet. In
  Kannada the main question often missed them.
- **A shared link has limits:** 10 minutes a call, 3 calls a person and ₹20 of credits a day in total. The page
  says so before the call. Calls at `localhost` are not counted.
- **Hosted on Railway,** on the free trial: no card needed, it stays awake, and it runs in Singapore. Render is the
  fallback, but it sleeps after 15 quiet minutes and takes about a minute to wake.
- **Jambavan is the voice on the call (26 December).** He replaces Tara. In the story he reminds Hanuman of his strength, so
  he reminds people of something they really finished: at the start, and once when stuck. Never more, so it doesn't become
  nagging. The code picks the reminder and the model only words it. His voice was slowed and
  deepened at first, but that sounded robotic. The owner then picked Rohan for English by ear. They liked a Bulbul v3 voice for Kannada, but v3 costs half as much again, so Kannada keeps Chetan.
- **The screen is the bear (26 December).** The owner chose this over a leather shadow puppet and a wooden toy. A quiet companion
  should look quiet, so on a silent call you see only closed eyes and a beard. He is also the ringing screen and the app icon.
- **One main thing on each screen (26 December).** The owner found the page cluttered. The details, the log and the questions
  after a call are folded away. That speech goes to Sarvam AI stays in plain sight.
- **One owner, not four helpers (26 December).** The owner saw that splitting one task between Narada, the squirrel, Jambavan
  and Jatayu left nobody responsible for it. Jambavan now does all of it, and the others are off the screen.
- **He calls back.** Stopping before the task is done used to leave only a note. Now the end screen asks when to call back.
  The person always picks. He never books a call by himself, so it can't turn into nagging.
- **"Done" and "stopping for now" are different.** Both used to be saved as finished, which would lose the call-back and
  later remind someone of a win they never had. If that check fails, the call counts as done.
- **He notices trouble nobody asks about (26 December).** Each sentence was judged alone, so a row of unhappy mutters was
  ignored one by one. He reads the last few together.
- **He offers, he doesn't advise.** "Want one small step?" is easy to ignore if he is wrong. He waits for a pause, offers twice a
  call at most, and stops when told it is too much. An ignored offer counts as an ignored check-in, so it learns from it.
- **Drifting is timed from when it started,** so laughing at a video doesn't keep putting him off.
- **Ringing works on a locked phone.** On 26 December all 5 test rings arrived on one phone. The target was 4.
- **Packed with Docker (26 December),** so it runs the same on Railway, on another host or on a laptop. Booked rings and
  ring keys live on a small Railway volume, so an update doesn't lose them.
- **It will ring people (26 December, being built).** You say when to start, and it calls through a phone
  notification. A real phone call needs a paid service.
- **He prepares the task before the ring (built 26 December):** a draft, an outline or a short plan, plus
  two small steps. The person decides, finishes and sends. This replaces "it never does the task".
- **Blanks instead of guesses.** It knows only the task, so it writes `___` for the rest. Prism scores each draft, and
  one it doesn't trust is dropped. Then only the first step is used.
- **Small jobs, one at a time.** One long instruction to 105B gave muddled answers and leaked its own labels. Prism now picks
  the kind of help and 105B writes one thing at a time, which also stays under Sarvam's request limit.
- **Replaced by "one owner", above. Four helpers, each with one job:** Narada rings, the Ram Setu squirrel prepares, Jambavan is the voice on the
  call, and Jatayu notices when someone is stuck. Ganesha, Hanuman and Garuda appear only as silent, respectful
  art, because people pray to them.
- **A booked call rings up to 3 times,** 10 minutes apart, with an easier first step each time. Then it stops for
  the day, without guilt. A ring nobody answers in 2 minutes counts as a dodge.
- **The server keeps a booking only until the ringing is over:** the task, what was prepared, time,
  language and notification address. Answering or cancelling deletes it. This is the only thing
  it stores about people.
- **Rings go only to known notification services.** The page supplies the address, so the server checks it.
- **Ask him out loud (26 December).** "Call me at 4" or "remind me later" books a call. If there is no time, he asks once.
  He promises only after the page says it is booked, and says so when only the open page can ring. Before, he said he couldn't.
  Once it is booked he says bye and hangs up: asking for a later call means they are going. Before, he stayed, and asked
  "are we done?" when they said bye.
- **A reward for every finished task (26 December):** a stone on your own bridge, and a pebble for a part. Then "what's next?"
  while the person is warm. Stones are never taken away and there are no streaks, so a bad day costs nothing.
- **He takes your word for "done" (26 December).** "I'm done" used to get "are we done, or is there more?", and "it's done" was
  often ignored. A separate question now asks if the whole task is complete, and above 85% he says bye and the stone goes in.
  He still asks when it is unclear. A Done button does the same without talking. Hanging up means unfinished.
- **Turmeric instead of orange-red (26 December),** because the first colour was too loud. A dot by the language box
  opens eight colours. Only the hue differs, so none is too loud and black text stays readable. The choice stays in this browser. The icon is always turmeric.
- **A finish you can feel (26 December):** the stone falls with a thud, a splash and a buzz, Jambavan hops onto it, and it
  carries the task's name. A pebble only plops. The next place glows with your next task, one tap from a call. Every
  seventh stone reaches a place nobody is told about beforehand: a temple, a mango grove, a mountain at sunrise. The sound
  is made in the browser, so it costs nothing. Names of the last seven stones stay in this browser, and deleting a note
  takes its name off the stone.
- **He never says or asks the same thing twice in a row.** A repeated reply is written once more, and his check-ins alternate.
- **Eleven languages (26 December),** every one Bulbul can speak. The page changes too, not only the voice. Each has its own
  instructions in that language. Native speakers still need to check them.
- **Voice note (26 December):** say what is on your mind instead of typing it. Dictate, because one call gives a list.
  Approval by tapping, and nothing is saved or started before it. The list holds only what the person said.
- **Icons where they are clear, words where they aren't.** Each icon button keeps a spoken label.
- **Spend little.** The cheaper voice model everywhere, and the paid live tests once before a commit, not after each edit.
- **Voice notes go to Dictate live (26 December),** so the words show while the person speaks, for up to a minute. It costs the
  same as sending a clip. Speech recognition in the browser was left out: running it on the device works in few browsers.
- **A photo of a letter or notes (26 December):** letters are what people avoid most, and meeting notes hide their jobs.
  Document AI reads the page and 105B lists the jobs. Its own Extract was slower, vaguer and ignored the language asked for.
  The code, not the model, drops other people's jobs and any date or amount that isn't on the page. If the list comes back
  empty, without a first step or in the wrong language, it asks again, up to three times.
  Left for later: photos during a call, several pages at once, and booking a call from the due date.
- **His part, your part (26 December).** He writes what a message can finish, and stays on the line for the rest. He opens WhatsApp or
  email with it filled in, but never sends, pays or signs in: the person always sends.
- **"Same time tomorrow?" is asked only after a task people repeat (27 December),** such as practice or the gym. One tap books the next day. He never books it by himself.
- **"Only talk when I ask" is taken literally (27 December).** He then speaks only when called, for the rest of that call: no check-ins, offers or next steps.
  He also stays quiet while somebody reads out what they are writing. The button that ends a task says **All done**, because "I did it" was pressed after one step.
- **He never guesses exact facts (27 December).** Finger positions, amounts, settings and doses sound just as sure when they are wrong. He says he won't
  guess and sends the person to a video, book or label. The cost of a call also left the screen, because it worried people who weren't paying.
- **"Done" can mean only the step (27 December).** He knows what he asked for last, so finishing it gets the next step. The call ends only when they say
  the whole task is done.
- **No subject, no draft (27 December).** Given only "tell the owner", the model filled the gap with a leak, a fence or a lease. Now the code gives a
  greeting and a blank instead.
- **One line for somebody new (27 December).** The start screen says what the app does until the first task is saved.
- **Who it's for, in plain words (27 December).** Procrastination stays the headline. The README and the demo also say it's for anyone who finds
  it hard to start or stay focused, including people with ADHD. It's company, not a treatment, and claims nothing medical.
- **A call that was never picked up isn't over (27 December).** When all lines are busy, a booked call rings again later, up to its usual 3 rings.
- **He knows how long you've been at it (27 December).** Asked in Kannada, he once said "Tell me what time to call", and in Hindi and Odia
  that he has no clock. His instructions had the time, but easily lost among later rules. Now the last line says he knows it, in every
  language. After a switch he counts from when that task began. In Marathi he is given the whole sentence to say, because wording
  it himself he sometimes said six for seven.
- **A task stays until it's done (28 December).** A message put off with **Not now** can be written again from **What I remember**. An unfinished task
  keeps its due date after a call, a task whose rings all went unanswered is saved, and a full list drops finished tasks first.
- **Written in the person's language first, then translated and translated back.** They can't check a language they don't read, and Prism
  missed "tank" for "tap". Sarvam Translate is formal, which suits an owner or a school.
- **He works out who the words are for (26 December).** While somebody writes, "can you give me the first line?" sounds like a line of
  the letter. One more question in the same request asks whether it is for him, somebody nearby or the reader. Only a clear request
  makes him speak. Agreeing with him does not count as one.
- **He asks before giving advice (26 December).** "This is so annoying" used to get advice, mostly just after he had spoken. Now one more
  question, in the same request, asks whether the person wants help or only grumbles. A grumble gets "want one small step?" or
  silence. Saying you're stuck, asking or using his name still gets an answer. Just after he spoke he has to be surer, because "there's
  still too much" is an answer to him.
- **App icon (26 December):** Jambavan's face, black on orange, the same bear as on the call. The owner chose it from three.
- **A real example on the first screen (28 December).** Somebody new sees one voice note, the message he writes from it and the small step
  left. The message and the step came from the app itself, on made-up words. It goes away once there is something to remember.
- **A booking that gets stuck is taken back (28 December).** After 15 seconds without an answer from the server (5 for everything during a call) the page gives up and tells the server
  to forget that booking. The page picks the booking's secret name, so this works even when the answer never came. Finishing a task
  does the same for a call still being booked, so he doesn't ring for something already done.
- **Left out:** accounts, phone numbers, group calls and controlling other apps.

## What we borrowed

| From | Idea | Status |
|---|---|---|
| Claude Duet | It speaks first | Built |
| ChatGPT Dots | You can call it, see what it is doing and stop it | Built |
| Grok Bot | It remembers you between sessions | Built |
| Hermes Agent | It improves after each session | Built |
| Meta Muse | You control how often it speaks up | Built |

## Plan

1. Try the silence check-in on a real call. Interrupting it already works on one.
2. Try memory on a real task.
3. Try learning over several real calls. Different starts for different kinds of task (hard to start,
   deep focus, repetitive, against the clock) are an idea, not decided.
4. Put it online with spending limits and test on a phone (28 December).
5. Fix, record the demo and submit (29 December).
- The start screen asks what, then when, and one big button says what it will do. **Now** is already chosen, so calling right away
  stays one tap. The old **Call me later** opened an empty time box and a tick, which the first tester found confusing.

- **He writes messages for typed tasks too (29 December).** Only a voice note or a photo led to his message, so somebody who typed never found it.
  A quiet link now shows under the box once something is typed. It shows for every task, because checking first would send unfinished words to Sarvam.
## Open questions

- What is hardest for the first tester: starting, staying, finishing or coming back?
- Are the Kannada lines natural?
