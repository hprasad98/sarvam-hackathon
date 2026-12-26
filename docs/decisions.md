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

## Open questions

- What is hardest for the first tester: starting, staying, finishing or coming back?
- What does the final submission form ask for?
- Are the Kannada lines natural?
