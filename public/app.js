import { bookingFor, setUpBooking } from "./booking.js";
import { CHECK_IN_MINUTES, HELPS, habits, isFresh, learn, pattern, resetHabits, saveHabits } from "./habits.js";
import { forTask, forget, forgetAll, notes, remember, update, wins } from "./notes.js";

const $ = (id) => document.getElementById(id);
const player = new Audio();
let call; // { socket, stream, context, paused, startedAt, clock, lock }

const status = (word, detail = "") => {
  $("word").textContent = word;
  $("detail").textContent = detail;
  $("call").dataset.state = word.toLowerCase();
};
const show = (id) => {
  if (id === "call") for (const part of ["saved", "cost", "lesson", "ask"]) $(part).hidden = true;
  for (const view of ["start", "ringing", "call", "end"]) $(view).hidden = view !== id;
};
const problem = (text) => {
  $("problem").textContent = text;
  $("problem").hidden = !text;
};
const resting = () => status("Quiet", "I'm here. Say \"Jambavan\" if you need me.");

function log(message) {
  const row = document.createElement("li");
  const words = document.createElement("q");
  const why = document.createElement("span");
  words.textContent = message.text;
  why.textContent = `${message.action === "quiet" ? "Stayed quiet" : "Spoke"}: ${message.why}`;
  row.className = message.action;
  row.append(words, why);
  $("log").prepend(row);
}

/** What the squirrel got ready. It stays on screen after the call too. */
function showReady(prepared) {
  $("ready").hidden = !prepared?.lines.length;
  $("ready-text").textContent = prepared?.lines.join("\n") ?? "";
  $("ready-text").lang = $("language").value;
  $("ready-note").textContent = prepared?.lines.some((line) => line.includes("___")) ? "Fill in the blanks. Only you know those." : "";
  $("copy").textContent = "Copy";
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

function field(name, value) {
  const label = document.createElement("label");
  const input = document.createElement("input");
  input.maxLength = 160;
  input.value = value;
  label.append(name, input);
  return { label, input };
}

function editNote(row, note) {
  const done = field("Finished", note.done);
  const next = field("Where you stopped", note.next);
  const buttons = document.createElement("div");
  buttons.className = "buttons";
  const save = () => {
    update(note.id, { done: done.input.value.trim(), next: next.input.value.trim() });
    showNotes();
  };
  buttons.append(button("Save", save, ""), button("Cancel", showNotes));
  row.replaceChildren(done.label, next.label, buttons);
  done.input.focus();
}

const option = (value, text) => new Option(text, value);
$("check-in").append(...CHECK_IN_MINUTES.map((minutes) => option(minutes, `${minutes} minutes`)));
$("helps").append(option("", "Still finding out"), ...Object.entries(HELPS).map(([value, text]) => option(value, text)));
$("best").append(
  ...Object.entries(HELPS).map(([value, text]) => {
    const choice = button(text, () => answer("helps", value));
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
  $("pattern").textContent = `You often get stuck about ${minute} minutes in, so I check on you just before that.`;
}

let lesson; // what the last call taught it: { before, report, feedback, helps }

/** Works everything out again from before the call, so changing an answer never counts twice. */
function applyLesson() {
  const { before, report, helps } = lesson;
  const feedback = lesson.feedback ?? report.feedback;
  const { next, changes } = learn(before, { ...report, feedback });
  if (helps && helps !== before.helps) {
    next.helps = helps;
    changes.push(`I'll go with ${HELPS[helps].toLowerCase()} next time, because that helped most.`);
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

function showNotes() {
  const saved = notes();
  $("memory").hidden = saved.length === 0;
  $("notes").replaceChildren(
    ...saved.map((note) => {
      const row = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = note.task;
      const lines = [
        note.finished ? "All done." : "",
        note.done && `Finished: ${note.done}`,
        !note.finished && note.next && `Stopped at: ${note.next}`,
      ].filter(Boolean);
      const text = lines.map((line) => {
        const p = document.createElement("p");
        p.textContent = line;
        return p;
      });
      const buttons = document.createElement("div");
      buttons.className = "buttons";
      if (!note.finished) buttons.append(button("Pick up here", () => start(note.task, note), ""));
      buttons.append(
        button("Edit", () => editNote(row, note)),
        button("Delete", () => {
          forget(note.id);
          showNotes();
        }),
      );
      row.append(title, ...text, buttons);
      return row;
    }),
  );
}

async function start(task, note = forTask(task), prepared) {
  if (call || $("go").disabled) return;
  problem("");
  $("go").disabled = true;
  const now = habits();
  const mine = { task };
  try {
    mine.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    });
    mine.context = new AudioContext({ sampleRate: 16000 });
    await mine.context.audioWorklet.addModule("/mic.js");
  } catch (error) {
    mine.stream?.getTracks().forEach((track) => track.stop());
    mine.context?.close();
    $("go").disabled = false;
    return problem(
      error.name === "NotAllowedError"
        ? "I need the microphone to hear you. Allow it in your browser and try again."
        : "I couldn't open the microphone. Check that one is connected and try again.",
    );
  }
  call = mine;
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
  mine.socket.onclose = () => finish("Start another when you're ready.", "The call dropped.");
  mine.clock = setInterval(() => {
    const seconds = Math.floor((Date.now() - mine.startedAt) / 1000);
    $("clock").textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }, 500);
  navigator.wakeLock?.request("screen").then((lock) => (mine.lock = lock), () => {});

  $("log").replaceChildren();
  showReady(prepared);
  $("clock").textContent = "0:00";
  $("task-name").textContent = task;
  $("pause").textContent = "Pause listening";
  status("Calling", "Jambavan is picking up…");
  show("call");
  return true;
}

function receive(data) {
  if (data instanceof ArrayBuffer) {
    silence();
    player.src = URL.createObjectURL(new Blob([data], { type: "audio/mpeg" }));
    player.play().catch(played);
    return;
  }
  const message = JSON.parse(data);
  if (message.type === "say") status("Speaking", message.text);
  if (message.type === "partial") status("Hearing", message.text);
  if (message.type === "stop") {
    silence();
    if (!call?.paused) resting();
  }
  if (message.type === "noticed") {
    const row = document.createElement("li");
    row.className = "speak";
    row.append(Object.assign(document.createElement("span"), { textContent: `Jatayu noticed: ${message.why}` }));
    $("log").prepend(row);
  }
  if (message.type === "heard") {
    log(message);
    if (message.action === "quiet") resting();
    else status("Thinking");
  }
  if (message.type === "task") {
    call.task = message.task;
    $("task-name").textContent = message.task;
    showReady();
  }
  if (message.type === "note") call.note = { done: message.done, next: message.next };
  if (message.type === "report") call.report = message;
  if (message.type === "error") {
    problem(message.message);
    setTimeout(() => problem(""), 6000);
  }
  if (message.type === "refused") return finish(message.message, "Not right now.");
  if (message.type === "ended") {
    keepNote(message.finished);
    if (call.report) {
      lesson = { before: habits(), report: call.report };
      applyLesson();
    }
    $("ask").hidden = !call.report;
    $("cost").hidden = !message.cost;
    $("cost").textContent = `This call used about ₹${Math.max(message.cost, 0.01).toFixed(2)} of Sarvam credits.`;
    const goodbye = !player.paused && player.src;
    const text = message.minutes < 1 ? "You showed up. That counts." : `You stayed with it for ${message.minutes} minute${message.minutes === 1 ? "" : "s"}.`;
    if (goodbye) player.onended = () => finish(text);
    else finish(text);
    if (goodbye && call) call.socket.onclose = null;
  }
}

function keepNote(finished) {
  const { task, note } = call;
  $("saved").hidden = !note && !finished;
  if (!note && !finished) return;
  remember({ task, done: note?.done ?? "", next: note?.next ?? "", finished });
  $("saved").textContent = finished
    ? "I'll remember that you finished this."
    : `Next time we'll start from here: ${note.next || note.done}`;
}

function played() {
  if (call?.socket.readyState === WebSocket.OPEN) call.socket.send(JSON.stringify({ type: "played" }));
  if (call && !call.paused) resting();
}

function finish(text, title = "Good work.") {
  if (!call) return;
  const old = call;
  call = undefined;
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
  $("go").disabled = false;
  show("end");
}

player.onended = played;
$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  const task = $("task").value.trim();
  if (task) start(task);
});
$("pause").addEventListener("click", () => {
  call.paused = !call.paused;
  silence();
  call.socket.send(JSON.stringify({ type: "pause", paused: call.paused }));
  $("pause").textContent = call.paused ? "Listen again" : "Pause listening";
  if (call.paused) status("Paused", "The microphone is off.");
  else resting();
  for (const track of call.stream.getTracks()) track.enabled = !call.paused;
});
$("hang-up").addEventListener("click", () => {
  if (call.socket.readyState === WebSocket.OPEN) {
    call.socket.send(JSON.stringify({ type: "end" }));
    call.paused = true;
    silence();
    status("Saving", "Writing down where you stopped.");
  } else finish("Start another when you're ready.", "The call ended.");
});
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("ready-text").textContent);
    $("copy").textContent = "Copied";
  } catch {
    getSelection().selectAllChildren($("ready-text"));
  }
});
$("forget").addEventListener("click", () => {
  if (!confirm("Forget every note? This can't be undone.")) return;
  forgetAll();
  showNotes();
});
try {
  $("language").value = localStorage.getItem("stay-on-the-line.language") === "kn" ? "kn" : "en";
} catch {
  // Storage is turned off. English it is.
}
$("language").addEventListener("change", (event) => {
  try {
    localStorage.setItem("stay-on-the-line.language", event.target.value);
  } catch {
    // It still works for this visit.
  }
});
setUpBooking({ start, show, problem, busy: () => Boolean(call) });
$("later").addEventListener("click", () => {
  if ($("task").reportValidity() && $("when").reportValidity()) void bookingFor($("task").value.trim(), $("when").value, $("language").value);
});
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
  if (!confirm("Forget what I've learned about you? This can't be undone.")) return;
  resetHabits();
  showHabits();
});
$("again").addEventListener("click", () => {
  show("start");
  $("task").select();
});

// A shared link runs on the owner's credits, so say what a visitor can expect.
fetch("/limits")
  .then((response) => response.json())
  .then(({ callMinutes, callsPerPerson }) => {
    if (!callMinutes) return;
    const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
    $("limits").textContent = `This is a free demo. You get ${count(callsPerPerson, "call")} a day, up to ${count(callMinutes, "minute")} each.`;
    $("limits").hidden = false;
  })
  .catch(() => {});
