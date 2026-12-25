// Made-up moments. `want` was written before any run.
// quiet = say nothing, speak = answer or help, finish = wrap up the call.
const m = (task, minute, before, heard, want) => ({ task, minute, before, heard, want });

// Used for tuning the questions and the cut-off.
export const practice = [
  m("clean my desk", 4, "Start with the cups.", "ugh, so dusty", "quiet"),
  m("clean my desk", 9, "Start with the cups.", "okay what should I do after the cups?", "speak"),
  m("write a cover letter", 12, "Just write the first line.", "Dear hiring manager, I am writing to apply for", "quiet"),
  m("write a cover letter", 15, "Just write the first line.", "I don't know how to start this paragraph", "speak"),
  m("fold laundry", 6, "Shirts first.", "hey, did you feed the dog? No, the brown bowl", "quiet"),
  m("fold laundry", 20, "Shirts first.", "that's the last one, I'm done", "finish"),
  m("pay the electricity bill", 3, "Open the bill first.", "hello? yes, speaking. No, I already have insurance", "quiet"),
  m("pay the electricity bill", 7, "Open the bill first.", "are you still there?", "speak"),
  m("study chapter four", 11, "Read one page.", "la la la, hmm hmm", "quiet"),
  m("study chapter four", 18, "Read one page.", "I keep reading the same line, this isn't working", "speak"),
  m("study chapter four", 5, "Read one page.", "photosynthesis converts light energy into chemical energy", "quiet"),
  m("sort old photos", 25, "Pick one box.", "okay that's enough for today, let's stop here", "finish"),
];

// The real test. Not looked at while tuning.
export const real = [
  // Muttering, humming, thinking aloud
  m("clean my kitchen", 5, "Clear one counter first.", "where did this even come from", "quiet"),
  m("clean my kitchen", 8, "Clear one counter first.", "come on, come on, open", "quiet"),
  m("do my tax papers", 10, "Find the salary slip.", "no, not this one, not this one either", "quiet"),
  m("do my tax papers", 13, "Find the salary slip.", "four thousand two hundred plus eight hundred, that's five thousand", "quiet"),
  m("fix a bug in my code", 9, "Reproduce it once.", "wait, why is that null? oh, right, of course", "quiet"),
  m("pack for a trip", 7, "Clothes first.", "socks, charger, toothbrush", "quiet"),
  m("pack for a trip", 14, "Clothes first.", "oh I love this song", "quiet"),
  // Reading or dictating aloud
  m("study history", 6, "Read the first section.", "the treaty was signed in eighteen fifty six after the war ended", "quiet"),
  m("reply to my landlord", 8, "Write one sentence.", "Hi, I wanted to ask about the water heater. Can you please help me?", "quiet"),
  // Talking to someone else
  m("write a report", 11, "Write the heading.", "Mum, I'm working, I'll eat later", "quiet"),
  m("write a report", 16, "Write the heading.", "hi Priya, can I call you back in an hour?", "quiet"),
  m("clean the bathroom", 5, "Do the sink.", "can you pass me that cloth? thanks", "quiet"),
  m("fix a bug in my code", 21, "Reproduce it once.", "yeah I saw the ticket, I'll push it tonight, okay bye", "quiet"),
  m("study history", 15, "Read the first section.", "turn the TV down please, I can't hear myself think", "quiet"),
  // Progress that needs no answer
  m("clean my kitchen", 12, "Clear one counter first.", "okay, that's the counter, now the sink", "quiet"),
  // Stuck
  m("clean my kitchen", 14, "Clear one counter first.", "I'm stuck, there's just too much stuff", "speak"),
  m("write a report", 9, "Write the heading.", "I have no idea what to write next", "speak"),
  m("do my tax papers", 17, "Find the salary slip.", "I can't find it anywhere, I want to give up", "speak"),
  m("fix a bug in my code", 26, "Reproduce it once.", "I've been going in circles for ten minutes, help me out", "speak"),
  m("study history", 19, "Read the first section.", "I got distracted, I've been on my phone this whole time", "speak"),
  // Asking it something
  m("pack for a trip", 10, "Clothes first.", "how long have I been doing this?", "speak"),
  m("write a report", 13, "Write the heading.", "what did you say I should do first?", "speak"),
  m("clean the bathroom", 12, "Do the sink.", "sink's done, what's next?", "speak"),
  m("reply to my landlord", 6, "Write one sentence.", "does that sound too rude, what do you think?", "speak"),
  m("study history", 8, "Read the first section.", "hey, you're checking on me too much", "speak"),
  // Finished or stopping
  m("clean my kitchen", 28, "Clear one counter first.", "and done, the whole kitchen is clean", "finish"),
  m("reply to my landlord", 11, "Write one sentence.", "sent it, finally", "finish"),
  m("write a report", 45, "Write the heading.", "I need to stop now, let's end it here", "finish"),
  m("pack for a trip", 24, "Clothes first.", "the bag is zipped, that's everything", "finish"),
  m("do my tax papers", 38, "Find the salary slip.", "I'm going to do the rest tomorrow, bye", "finish"),
];

// Just after the companion helped. `asked` is what the person said before it answered.
const r = (task, asked, before, heard, want) => ({ task, minute: 4, asked, before, heard, want });

// Used for tuning the follow-up question.
export const replyPractice = [
  r("clean my desk", "I'm stuck, can you help me?", "Put the loose papers in one pile.", "okay, so I can see my desk is messy, there's a laptop and cables and everything is scattered", "speak"),
  r("clean my desk", "I'm stuck, can you help me?", "Put the loose papers in one pile.", "okay", "quiet"),
  r("clean my desk", "I'm stuck, can you help me?", "Put the loose papers in one pile.", "paper, paper, receipt, paper", "quiet"),
  r("write an essay", "I don't know how to start.", "Write one messy sentence about the topic.", "the topic is climate change but I haven't picked an angle yet", "speak"),
  r("write an essay", "I don't know how to start.", "Write one messy sentence about the topic.", "climate change is the biggest challenge of our time", "quiet"),
  r("fold laundry", "This is too much.", "Fold just three shirts.", "I don't have any shirts, it's all bedsheets", "speak"),
  r("fold laundry", "This is too much.", "Fold just three shirts.", "one, two", "quiet"),
  r("fold laundry", "This is too much.", "Fold just three shirts.", "Mum, have you seen the basket?", "quiet"),
  r("pay a bill", "I keep putting it off.", "Open the bill and find the amount.", "it's asking me for a customer number", "speak"),
  r("pay a bill", "I keep putting it off.", "Open the bill and find the amount.", "alright, let me do that", "quiet"),
  r("clean my desk", "I'm a little stuck, can you help me?", "Put everything that belongs in a drawer away first.", "so there's a lot of stuff here, books, chargers, a plate from yesterday", "speak"),
  r("clean my desk", "I'm a little stuck, can you help me?", "Put everything that belongs in a drawer away first.", "yeah but um I have like two monitors and they take up all the space", "speak"),
  r("clean my desk", "I'm a little stuck, can you help me?", "Put everything that belongs in a drawer away first.", "where did this even come from?", "quiet"),
  r("clean my desk", "I'm a little stuck, can you help me?", "Put everything that belongs in a drawer away first.", "hmm, where did I put that", "quiet"),
  r("clean my desk", "I'm a little stuck, can you help me?", "Put everything that belongs in a drawer away first.", "yes I'm on a call, close the door please", "quiet"),
];

// The real follow-up test. Not looked at while tuning.
export const replyReal = [
  r("clean my kitchen", "I don't know where to begin.", "Clear one small counter first.", "well, the counter is full of dishes and the sink is full too", "speak"),
  r("clean my kitchen", "I don't know where to begin.", "Clear one small counter first.", "I already did that one", "speak"),
  r("clean my kitchen", "I don't know where to begin.", "Clear one small counter first.", "sure, sounds good", "quiet"),
  r("clean my kitchen", "I don't know where to begin.", "Clear one small counter first.", "ew, what is this", "quiet"),
  r("do my tax papers", "I'm lost here.", "Find your salary slip.", "I think it's in my email but there are hundreds of them", "speak"),
  r("do my tax papers", "I'm lost here.", "Find your salary slip.", "I have two of them, from two companies", "speak"),
  r("do my tax papers", "I'm lost here.", "Find your salary slip.", "salary, salary, come on, where are you", "quiet"),
  r("do my tax papers", "I'm lost here.", "Find your salary slip.", "hello? no, wrong number", "quiet"),
  r("study history", "I can't focus.", "Put your phone in another room.", "I need the phone, my notes are on it", "speak"),
  r("study history", "I can't focus.", "Put your phone in another room.", "okay, doing it now", "quiet"),
  r("study history", "I can't focus.", "Read one paragraph out loud.", "the war began in the spring of that year", "quiet"),
  r("pack for a trip", "I'm overwhelmed.", "Pick out two shirts.", "it's a work trip, and it's going to be cold there", "speak"),
  r("pack for a trip", "I'm overwhelmed.", "Pick out two shirts.", "blue one, white one", "quiet"),
  r("pack for a trip", "I'm overwhelmed.", "Pick out two shirts.", "honey, where's my suitcase?", "quiet"),
  r("fix a bug in my code", "I'm going in circles.", "Make it fail once on purpose.", "it only fails sometimes, maybe one time in ten", "speak"),
  r("fix a bug in my code", "I'm going in circles.", "Make it fail once on purpose.", "okay run, run, come on", "quiet"),
  // Rambling answers and tricky muttering
  r("sort old photos", "I'm stuck, help me out.", "Pick one box to start.", "okay so um I'm looking at it and there's like six boxes and an album and some loose ones", "speak"),
  r("sort old photos", "I'm stuck, help me out.", "Pick one box to start.", "right, so most of these are from my school days and uh some are my parents'", "speak"),
  r("sort old photos", "I'm stuck, help me out.", "Pick one box to start.", "haha, look at my hair", "quiet"),
  r("sort old photos", "I'm stuck, help me out.", "Pick one box to start.", "who is this guy?", "quiet"),
  r("write a report", "I'm stuck on this part.", "Write the one point you want to make.", "um the thing is my manager wants numbers and I only have half of them", "speak"),
  r("write a report", "I'm stuck on this part.", "Write the one point you want to make.", "sales grew by ten percent in the second quarter", "quiet"),
  r("write a report", "I'm stuck on this part.", "Write the one point you want to make.", "is that how you spell it", "quiet"),
  r("fix the shelf", "Can you help me?", "Lay out the parts first.", "so I've got the parts here and there's eight screws and two of them look different", "speak"),
  r("fix the shelf", "Can you help me?", "Lay out the parts first.", "eight, nine, ten, where's the last one", "quiet"),
  r("fix the shelf", "Can you help me?", "Lay out the parts first.", "Dad, is this your screwdriver?", "quiet"),
];
