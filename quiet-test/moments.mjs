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
