import { bear, clearBridge, drawBridge, land, lay, listen, praise, quiet, stepFor, unname } from "./bridge.js";
import { after, dropCallFor, bookByVoice, bookCall, chooseNow, chosenTime, justBooked, next, setUpBooking } from "./booking.js";
import { setUpPaper } from "./paper.js";
import { cancelRecording, setUpPlan, writeAgain } from "./plan.js";
import { CHECK_IN_MINUTES, HELPS, habits, isFresh, learn, pattern, resetHabits, saveHabits } from "./habits.js";
import { LANGUAGES, choose, language, t, translatePage } from "./words.js";
import { forTask, forget, forgetAll, notes, remember, update, wins } from "./notes.js";

const $ = (id) => document.getElementById(id);
translatePage();
document.querySelector(".bar img").replaceWith(bear({ width: 64, height: 64, "aria-hidden": "true" }));

const root = document.documentElement.style;
const HUES = [25, 55, 80, 150, 195, 250, 305, 350]; // coral, orange, turmeric, green, teal, blue, lavender, pink
function showHues() {
  const now = Number(root.getPropertyValue("--hue") || 80);
  [...$("hues").children].forEach((dot, n) => dot.setAttribute("aria-pressed", String(HUES[n] === now)));
}
$("hues").append(
  ...HUES.map((hue, n) => {
    const dot = button("", () => {
      root.setProperty("--hue", hue);
      showHues();
      try {
        localStorage.setItem("stay-on-the-line.hue", hue);
      } catch {
        // Changed for now, just not kept.
      }
    });
    dot.style.setProperty("--dot", hue);
    dot.setAttribute("aria-label", t("Colour {n}", { n: n + 1 }));
    return dot;
  }),
);
showHues();
$("colour").addEventListener("click", () => {
  $("hues").hidden = !$("hues").hidden;
  $("colour").setAttribute("aria-expanded", String(!$("hues").hidden));
});
const player = new Audio();
let call; // { socket, stream, context, paused, startedAt, clock, lock }

const status = (word, detail = "") => {
  $("word").textContent = t(word);
  $("detail").textContent = detail;
  $("call").dataset.state = word.toLowerCase();
};
const show = (id) => {
  if (id === "call") {
    for (const part of ["saved", "see-notes", "lesson", "ask"]) $(part).hidden = true;
    chooseNow();
  }
  if (id === "start") $("go").after($("booked"));
  if (id !== "start") cancelRecording();
  for (const view of ["start", "ringing", "call", "end"]) $(view).hidden = view !== id;
};
const problem = (text) => {
  $("problem").textContent = text;
  $("problem").hidden = !text;
};
const resting = (why = "I'm here") => status("Quiet", t("{why}. Say \"Jambavan\" if you need me.", { why: t(why) }));

function log(message) {
  const row = document.createElement("li");
  const words = document.createElement("q");
  const why = document.createElement("span");
  words.textContent = message.text;
  why.textContent = `${message.action === "quiet" ? t("Stayed quiet") : t("Spoke")}: ${t(message.why)}`;
  row.className = message.action;
  row.append(words, why);
  $("log").prepend(row);
}

/** What was prepared. It stays on screen after the call too. */
function showReady(prepared) {
  $("ready").hidden = !prepared?.lines.length;
  $("ready-text").textContent = prepared?.lines.join("\n") ?? "";
  $("ready-text").lang = $("language").value;
  $("ready-note").textContent = prepared?.lines.some((line) => line.includes("___")) ? t("Fill in the blanks. Only you know those.") : "";
  icon($("copy"), "copy", t("Copy"));
  $("why").before($("ready"));
}

function silence() {
  player.pause();
  if (player.src) URL.revokeObjectURL(player.src);
  player.removeAttribute("src");
}

function button(text, action, look = "plain") {
  const element = document.createElement("button");
  element.type = "button";
  element.className = look;
  element.textContent = text;
  element.addEventListener("click", action);
  return element;
}

/** A picture instead of words. The words stay for screen readers and as a tooltip. */
function icon(element, name, words) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#i-${name}`);
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.append(use);
  element.replaceChildren(svg);
  element.setAttribute("aria-label", words);
  element.title = words;
  return element;
}

const showPause = (paused) => icon($("pause"), paused ? "mic-off" : "mic", paused ? t("Listen again") : t("Pause listening"));

function field(name, value) {
  const label = document.createElement("label");
  const input = document.createElement("input");
  input.maxLength = 160;
  input.value = value;
  label.append(name, input);
  return { label, input };
}

function editNote(row, note) {
  const done = field(t("Finished"), note.done);
  const next = field(t("Where you stopped"), note.next);
  const buttons = document.createElement("div");
  buttons.className = "buttons";
  const save = () => {
    update(note.id, { done: done.input.value.trim(), next: next.input.value.trim() });
    showNotes();
  };
  buttons.append(button(t("Save"), save, ""), button(t("Cancel"), showNotes));
  row.replaceChildren(done.label, next.label, buttons);
  done.input.focus();
}

const option = (value, text) => new Option(text, value);
$("check-in").append(...CHECK_IN_MINUTES.map((minutes) => option(minutes, t("{n} minutes", { n: minutes }))));
$("helps").append(option("", t("Still finding out")), ...Object.entries(HELPS).map(([value, text]) => option(value, t(text))));
$("best").append(
  ...Object.entries(HELPS).map(([value, text]) => {
    const choice = button(t(text), () => answer("helps", value));
    choice.dataset.helps = value;
    return choice;
  }),
);

function showHabits() {
  const now = habits();
  const minute = pattern(now);
  $("learned").hidden = isFresh(now) && notes().length === 0;
  $("nothing-yet").hidden = !isFresh(now);
  $("unlearn").hidden = isFresh(now);
  $("check-in").value = now.checkIn;
  $("helps").value = now.helps;
  $("pattern").hidden = minute === undefined;
  $("pattern").textContent = t("You often get stuck about {n} minutes in, so I check on you just before that.", { n: minute });
}

let lesson; // what the last call taught it: { before, report, feedback, helps }

/** Works everything out again from before the call, so changing an answer never counts twice. */
function applyLesson() {
  const { before, report, helps } = lesson;
  const feedback = lesson.feedback ?? report.feedback;
  const { next, changes } = learn(before, { ...report, feedback });
  if (helps && helps !== before.helps) {
    next.helps = helps;
    changes.push(t("Next time I'll go with what helped most: {help}.", { help: t(HELPS[helps]) }));
  }
  saveHabits(next);
  $("changes").replaceChildren(
    ...changes.map((text) => {
      const row = document.createElement("li");
      row.textContent = text;
      return row;
    }),
  );
  $("lesson").hidden = changes.length === 0;
  for (const choice of $("amount").children) choice.setAttribute("aria-pressed", choice.dataset.feedback === feedback);
  for (const choice of $("best").children) choice.setAttribute("aria-pressed", choice.dataset.helps === helps);
  showHabits();
}

function answer(question, value) {
  lesson[question] = value;
  applyLesson();
}

/** A task nobody has worked on yet, such as one from a voice note. */
const isWaiting = (note) => Boolean(note && !note.finished && !note.done && !note.next);

function showNotes() {
  const saved = notes();
  $("memory").hidden = saved.length === 0;
  $("intro").hidden = $("example").hidden = saved.length > 0; // only for somebody new
  $("notes").replaceChildren(
    ...saved.map((note) => {
      const row = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = note.task;
      const lines = [
        note.finished ? t("All done.") : "",
        !note.finished && note.due,
        isWaiting(note) && note.steps?.[0],
        note.done && `${t("Finished")}: ${note.done}`,
        !note.finished && note.next && `${t("Stopped at")}: ${note.next}`,
      ].filter(Boolean);
      const text = lines.map((line) => {
        const p = document.createElement("p");
        p.textContent = line;
        return p;
      });
      const buttons = document.createElement("div");
      buttons.className = "buttons";
      const his = !note.finished && note.his; // a message may be all it takes, so that comes first
      if (his) buttons.append(button(t("Write a message for me"), () => writeAgain(note), "write"));
      if (!note.finished) buttons.append(button(isWaiting(note) ? t("Call me now") : t("Pick up here"), () => start(note.task, note), his ? "plain" : ""));
      buttons.append(
        icon(button("", () => editNote(row, note), "quiet"), "edit", t("Edit")),
        icon(button("", () => {
          forget(note.id);
          unname(note.task);
          showNotes();
        }, "quiet"), "delete", t("Delete")),
      );
      row.append(title, ...text, buttons);
      return row;
    }),
  );
}

async function start(task, note = forTask(task), prepared) {
  if (call || $("go").disabled) return;
  problem("");
  cancelRecording();
  // He hasn't seen them work on it, so it goes as a plan and not as where they stopped.
  if (isWaiting(note)) {
    const { steps = [], due } = note;
    if (steps.length) prepared ??= { kind: "hands", first: steps[0], smaller: steps[1] ?? steps[0], lines: due ? [due, ...steps] : steps };
    note = undefined;
  }
  $("go").disabled = true;
  listen(); // now, while this is still the tap
  const now = habits();
  const mine = { task };
  // Says once, and at once, whether he picked up. A booked call is only over when he did.
  mine.settle = (pickedUp) => {
    mine.settle = () => {};
    mine.onSettled?.(pickedUp);
  };
  try {
    mine.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    });
    mine.context = new AudioContext({ sampleRate: 16000 });
    await mine.context.audioWorklet.addModule("/mic.js");
  } catch (error) {
    mine.stream?.getTracks().forEach((track) => track.stop());
    mine.context?.close();
    quiet();
    $("go").disabled = false;
    return problem(
      error.name === "NotAllowedError"
        ? t("I need the microphone to hear you. Allow it in your browser and try again.")
        : t("I couldn't open the microphone. Check that one is connected and try again."),
    );
  }
  call = mine;
  $("again-tomorrow").hidden = true;
  mine.paused = false;
  mine.startedAt = Date.now();
  mine.socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/call`);
  mine.socket.binaryType = "arraybuffer";

  const mic = new AudioWorkletNode(mine.context, "mic");
  mic.port.onmessage = ({ data }) => {
    if (!mine.paused && mine.socket.readyState === WebSocket.OPEN) mine.socket.send(data);
  };
  mine.context.createMediaStreamSource(mine.stream).connect(mic);

  mine.socket.onopen = () => mine.socket.send(JSON.stringify({ type: "start", task, note: note && { done: note.done, next: note.next }, habits: { ...now, stuckAt: pattern(now) }, language: $("language").value, prepared, wins: wins(task, note) }));
  mine.socket.onmessage = ({ data }) => receive(data);
  mine.socket.onclose = () => {
    mine.settle(false);
    finish(t("Start another when you're ready."), t("The call dropped."));
  };
  mine.clock = setInterval(() => {
    const seconds = Math.floor((Date.now() - mine.startedAt) / 1000);
    $("clock").textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }, 500);
  navigator.wakeLock?.request("screen").then((lock) => (mine.lock = lock), () => {});

  $("log").replaceChildren();
  showReady(prepared);
  $("clock").textContent = "0:00";
  $("task-name").textContent = task;
  showPause(false);
  status("Calling", t("Jambavan is picking up…"));
  $("done").disabled = false;
  show("call");
  return mine;
}

/** Some phones never say that the sound has ended. Then the call would hang on his last words. */
let late;
function waitFor(seconds) {
  clearTimeout(late);
  late = setTimeout(() => {
    if (player.paused) return;
    player.pause();
    player.onended?.();
  }, seconds * 1000);
}
player.addEventListener("loadedmetadata", () => Number.isFinite(player.duration) && waitFor(player.duration + 2));

function receive(data) {
  if (data instanceof ArrayBuffer) {
    silence();
    player.src = URL.createObjectURL(new Blob([data], { type: "audio/mpeg" }));
    player.play().catch(played);
    waitFor(15); // until its real length is known
    return;
  }
  const message = JSON.parse(data);
  if (message.type === "say") call.settle(true);
  if (message.type === "refused") call.settle(false);
  if (message.type === "error") call.failed = true; // it may still recover
  if (message.type === "say") status("Speaking", (call.said = message.text));
  if (message.type === "partial") status("Hearing", message.text);
  if (message.type === "stop") {
    silence();
    if (!call?.paused) resting();
  }
  if (message.type === "noticed") {
    const row = document.createElement("li");
    row.className = "speak";
    row.append(Object.assign(document.createElement("span"), { textContent: `${t("Spoke")}: ${t(message.why)}` }));
    $("log").prepend(row);
  }
  if (message.type === "heard") {
    log(message);
    if (message.action === "quiet") resting(message.why);
    else status("Thinking");
  }
  if (message.type === "task") {
    call.task = message.task;
    $("task-name").textContent = message.task;
    showReady();
  }
  if (message.type === "book") {
    const { socket, task } = call;
    void bookByVoice(message.when, task).then((booked) => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify({ type: "booked", ...booked })));
  }
  if (message.type === "note") call.note = { done: message.done, next: message.next };
  if (message.type === "report") call.report = message;
  if (message.type === "error") {
    problem(t(message.message));
    setTimeout(() => problem(""), 6000);
  }
  if (message.type === "refused") {
    call.refused = true;
    call.finished = true; // nothing was started, so nothing to come back to
    return finish(t(message.message), t("Not right now."));
  }
  if (message.type === "ended") {
    keepNote(message.finished);
    call.finished = message.finished;
    call.repeats = message.repeats;
    if (call.report) {
      lesson = { before: habits(), report: call.report };
      applyLesson();
    }
    $("ask").hidden = !call.report;
    const goodbye = !player.paused && player.src;
    const text = message.minutes < 1 ? t("You showed up. That counts.") : message.minutes === 1 ? t("You stayed with it for a minute.") : t("You stayed with it for {n} minutes.", { n: message.minutes });
    if (goodbye) player.onended = () => finish(text);
    else finish(text);
    if (goodbye && call) call.socket.onclose = null;
  }
}

function keepNote(finished) {
  const { task, note } = call;
  $("saved").hidden = $("see-notes").hidden = !note && !finished;
  if (!note && !finished) return;
  remember({ task, done: note?.done ?? "", next: note?.next ?? "", finished });
  $("saved").textContent = finished
    ? t("I'll remember that you finished this.")
    : `${t("Next time we'll start from here")}: ${note.next || note.done}`;
}

function played() {
  if (call?.socket.readyState === WebSocket.OPEN) call.socket.send(JSON.stringify({ type: "played" }));
  // His words stay up, so a question isn't missed when the sound is low.
  if (call && !call.paused) call.said ? status("Quiet", call.said) : resting();
}

/** The reward comes at once, and only for something real. Then the next task is one tap away. */
function reward(old) {
  const kind = old.finished ? "s" : old.note?.done ? "p" : "";
  const earned = Boolean(kind) && !old.refused;
  const open = notes().filter((note) => !note.finished);
  $("reward").hidden = !earned;
  if (earned) {
    const all = lay(kind, old.task);
    const [first] = open;
    const next = first && { task: first.task, step: stepFor(first), go: () => start(first.task, first) };
    drawBridge($("bridge"), all, { task: old.task, next });
    // Said as it lands, which also lets a screen reader hear it once the screen is up.
    $("praise").textContent = "";
    setTimeout(() => ($("praise").textContent = praise(all)), land(kind) + 100);
  } else quiet();
  $("next").hidden = !old.finished || old.refused;
  // The first unfinished task is already the glowing stone above.
  $("next-tasks").replaceChildren(
    ...open.slice(1, 2).map((note) => button(note.task, () => start(note.task, note))),
    button(t("Something new"), () => $("again").click()),
  );
  $("again").hidden = !$("next").hidden;
}

let unfinished; // the task the last call left open: { task, left }

function finish(text, title = t("Good work.")) {
  if (!call) return;
  const old = call;
  call = undefined;
  old.settle(!old.failed);
  clearInterval(old.clock);
  old.socket.onclose = null;
  old.socket.close();
  old.stream.getTracks().forEach((track) => track.stop());
  old.context.close();
  old.lock?.release();
  silence();
  showNotes();
  player.onended = played;
  $("result-title").textContent = title;
  $("result").textContent = text;
  $("again").before($("ready"));
  reward(old);
  // He owns the task until it's done, so an unfinished one gets another call.
  if (old.finished && !old.refused) dropCallFor(old.task);
  unfinished = old.finished ? undefined : { task: old.task, left: old.note?.next };
  $("callback").after($("booked"));
  $("callback").hidden = !unfinished || !$("booked").hidden;
  $("again-tomorrow").hidden = !old.finished || !old.repeats || !$("booked").hidden;
  if (!$("again-tomorrow").hidden) {
    const { task, startedAt } = old;
    const at = startedAt + 24 * 60 * 60_000;
    $("yes-tomorrow").onclick = () => void bookCall({ task, at, language: $("language").value });
  }
  $("go").disabled = false;
  show("end");
  scrollTo(0, 0);
}

player.onended = played;
/** The task in the box, or else a plain word on what to do first. */
function named() {
  const task = $("task").value.trim();
  if (!task) {
    $("said").textContent = t("First tell me what you keep putting off. Type it, or tap the microphone.");
    $("task").focus();
  }
  return task;
}
/** Calls now or books it, whichever time is chosen. */
function begin(task) {
  const at = task && chosenTime();
  if (at === 0) return void start(task);
  if (!at) return;
  void bookCall({ task, at, language: $("language").value });
}
$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  // "Now" is chosen again once a call is booked, so a quick second tap does nothing or it would start a call too.
  if (!justBooked()) begin(named());
});
// Holding Enter down counts once.
$("form").addEventListener("keydown", (event) => event.key === "Enter" && event.repeat && event.preventDefault());
$("pause").addEventListener("click", () => {
  call.paused = !call.paused;
  silence();
  call.socket.send(JSON.stringify({ type: "pause", paused: call.paused }));
  showPause(call.paused);
  if (call.paused) status("Paused", t("The microphone is off."));
  else resting();
  for (const track of call.stream.getTracks()) track.enabled = !call.paused;
});
$("done").addEventListener("click", () => {
  if (call.socket.readyState !== WebSocket.OPEN) return;
  call.settle(true);
  call.paused = true;
  silence();
  call.socket.send(JSON.stringify({ type: "done" }));
  $("done").disabled = true;
});
$("hang-up").addEventListener("click", () => {
  call.settle(true); // their choice, so he doesn't ring again
  if (call.socket.readyState === WebSocket.OPEN) {
    call.socket.send(JSON.stringify({ type: "end" }));
    call.paused = true;
    silence();
    status("Saving", t("Writing down where you stopped."));
  } else finish(t("Start another when you're ready."), t("The call ended."));
});
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("ready-text").textContent);
    icon($("copy"), "check", t("Copied"));
  } catch {
    getSelection().selectAllChildren($("ready-text"));
  }
});
$("forget").addEventListener("click", () => {
  if (!confirm(t("Forget every note and your bridge? This can't be undone."))) return;
  forgetAll();
  clearBridge();
  showNotes();
});
$("language").append(...Object.entries(LANGUAGES).map(([code, name]) => Object.assign(option(code, name), { lang: code })));
$("language").value = language;
$("task").addEventListener("input", () => ($("said").textContent = "")); // an old problem no longer matters
$("task").value = sessionStorage.getItem("task") ?? "";
sessionStorage.removeItem("task");
$("language").addEventListener("change", (event) => {
  sessionStorage.setItem("task", $("task").value);
  choose(event.target.value);
});
setUpBooking({ start, show, problem, showNotes, busy: () => Boolean(call) });
/** They sent a message he wrote. That finishes the task, so it gets its stone. */
function sent(note) {
  update(note.id, { task: note.task, finished: true });
  dropCallFor(note.task);
  lay("s", note.task);
  showNotes();
  $("said").textContent = t("Sent. That's one thing off your list.");
}
setUpPlan({ begin, showNotes, sent, busy: () => Boolean(call) || $("go").disabled });
setUpPaper(() => Boolean(call) || $("go").disabled);
const callBack = (at) => void bookCall({ ...unfinished, at, language: $("language").value });
for (const choice of $("callback").querySelectorAll("[data-minutes]")) choice.addEventListener("click", () => callBack(after(Number(choice.dataset.minutes))));
$("back-set").addEventListener("click", () => ($("back-at").value ? callBack(next($("back-at").value)) : $("back-at").focus()));
showNotes();
showHabits();
for (const choice of $("amount").children) choice.addEventListener("click", () => answer("feedback", choice.dataset.feedback));
$("undo").addEventListener("click", () => {
  lesson = { before: lesson.before, report: {} };
  applyLesson();
});
$("check-in").addEventListener("change", (event) => saveHabits({ ...habits(), checkIn: Number(event.target.value) }));
$("helps").addEventListener("change", (event) => saveHabits({ ...habits(), helps: event.target.value }));
$("unlearn").addEventListener("click", () => {
  if (!confirm(t("Forget what I've learned about you? This can't be undone."))) return;
  resetHabits();
  showHabits();
});
$("again").addEventListener("click", () => {
  show("start");
  $("task").value = "";
  $("task").focus();
});

$("see-notes").addEventListener("click", () => {
  show("start");
  $("memory").scrollIntoView();
});

// A shared link runs on the owner's credits, so say what a visitor can expect.
fetch("/limits")
  .then((response) => response.json())
  .then(({ callMinutes, callsPerPerson }) => {
    if (!callMinutes) return;
    $("limits").textContent = t("This is a free demo. Calls a day: {calls}. Minutes in each: {minutes}.", { calls: callsPerPerson, minutes: callMinutes });
    $("limits").hidden = false;
  })
  .catch(() => {});
