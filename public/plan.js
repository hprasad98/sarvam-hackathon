// The voice note: say what's on your mind, check the list, then pick one. Nothing is kept before "Looks good".
import { dropMessage, setUpMessage, showMessage } from "./message.js";
import { addWaiting, forTask, notes, update } from "./notes.js";
import { language, t } from "./words.js";

const $ = (id) => document.getElementById(id);
const SECONDS = 60;
let page; // what app.js lends us: { begin, showNotes, sent, busy }
let turn = 0; // goes up to drop whatever is still on its way
let again; // what "Say it again" does: another voice note, or another photo
let words = ""; // what they said in the voice note, only until their messages are written
let recording; // { stream, context, socket, clock }: from the tap until the list is back

const say = (text = "") => ($("said").textContent = text);

/** One view at a time, in the same place: "form", "approve" or "pick". */
function view(name) {
  for (const id of ["form", "approve", "message", "pick"]) $(id).hidden = id !== name;
}

/** The button and the box beside it: "idle", "listening" or "sorting". */
function state(name) {
  const listening = name === "listening";
  $("form").classList.toggle("listening", name !== "idle");
  $("task").hidden = name !== "idle";
  if (name === "idle") $("live").textContent = "";
  $("counting").hidden = name === "idle";
  $("mic").disabled = name === "sorting";
  $("snap").hidden = listening;
  $("snap").disabled = name === "sorting";
  $("mic").querySelector("use").setAttribute("href", listening ? "#i-stop" : "#i-mic");
  $("mic").setAttribute("aria-label", listening ? t("Stop") : t("Say it instead"));
  $("mic").title = listening ? t("Stop") : t("Say it instead");
}

/** Lets go of the microphone. */
function release(mine) {
  clearInterval(mine?.clock);
  mine?.stream?.getTracks().forEach((track) => track.stop());
  if (mine?.context?.state !== "closed") void mine?.context?.close();
}

let letGo = () => {}; // closes the camera
/** `close` runs whenever a call, a ring or a newer note takes over. */
export const onCancel = (close) => (letGo = close);

/** Back to the empty form, dropping whatever was going on. */
export function restart() {
  cancelRecording();
  view("form");
  say();
}

/** A call or a ring comes first. */
export function cancelRecording() {
  turn++;
  release(recording);
  recording?.socket?.close();
  recording = undefined;
  dropMessage();
  letGo();
  if (!$("counting").hidden) say();
  if (!$("pick").hidden || !$("message").hidden) view("form"); // its tasks are already saved
  state("idle");
}

async function record() {
  if (page.busy()) return;
  cancelRecording();
  const now = turn;
  const mine = {};
  view("form");
  say();
  $("mic").disabled = true;
  try {
    mine.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    mine.context = new AudioContext({ sampleRate: 16000 });
    await mine.context.audioWorklet.addModule("/mic.js");
  } catch (error) {
    release(mine);
    if (now !== turn) return;
    state("idle");
    return say(
      error.name === "NotAllowedError"
        ? t("I need the microphone to hear you. Allow it in your browser and try again.")
        : t("I couldn't open the microphone. Check that one is connected and try again."),
    );
  }
  if (now !== turn) return release(mine);
  words = "";
  recording = mine;
  listen(mine, now);
}

/** For anything else that becomes a list, like a photo. Shows `text` while it works. A newer note, a call or a ring drops it. */
export function begin(text) {
  cancelRecording();
  const now = turn;
  view("form");
  say();
  words = "";
  state("sorting");
  $("counting").textContent = text;
  return (problem, tasks, retry) => {
    if (now !== turn) return;
    state("idle");
    say(problem);
    if (tasks) approve(tasks, retry);
  };
}

/** Sends the sound as it is spoken, and shows the words that come back. */
function listen(mine, now) {
  const waiting = [];
  mine.socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/note?language=${language}`);
  const send = (data) => {
    if (mine.socket.readyState === WebSocket.OPEN) mine.socket.send(data);
    else if (mine.socket.readyState === WebSocket.CONNECTING) waiting.push(data);
  };
  const mic = new AudioWorkletNode(mine.context, "mic");
  mic.port.onmessage = ({ data }) => send(data);
  mine.context.createMediaStreamSource(mine.stream).connect(mic);
  mine.stop = () => {
    mine.stop = undefined;
    release(mine);
    send(JSON.stringify({ type: "end" }));
    state("sorting");
    $("counting").textContent = t("Sorting it into tasks…");
  };

  const finish = (text, tasks) => {
    if (now !== turn) return;
    release(mine);
    recording = undefined;
    state("idle");
    say(text);
    if (tasks) approve(tasks);
  };
  mine.socket.onopen = () => waiting.splice(0).forEach((data) => mine.socket.send(data));
  mine.socket.onmessage = ({ data }) => {
    if (now !== turn) return;
    const message = JSON.parse(data);
    if (message.type === "words") {
      words = message.text;
      $("live").textContent = message.text;
      $("live").scrollTop = $("live").scrollHeight;
    }
    if (message.type === "refused") finish(t("That's enough voice notes for today. You can still type your task."));
    if (message.type === "tasks") message.tasks.length ? finish("", message.tasks) : finish(t("I didn't hear anything to do. Try again?"));
  };
  // Also when it failed: by now a list would have come.
  mine.socket.onclose = () => recording === mine && finish(t("I couldn't sort that out. Please try again."));

  const until = Date.now() + SECONDS * 1000;
  const count = () => {
    const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    $("counting").textContent = t("Listening. {n} seconds left.", { n: left });
    if (!left) mine.stop?.();
  };
  state("listening");
  mine.clock = setInterval(count, 250);
  count();
  $("mic").focus();
}

function remove(label, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-delete"/></svg>';
  button.setAttribute("aria-label", label);
  button.title = label;
  button.addEventListener("click", action);
  return button;
}

/** Puts a task on his side or theirs. */
function give(item, his) {
  item.his = his;
  item.querySelector(".swap").textContent = his ? t("I'll do this myself") : t("Write a message for me");
  item.querySelector(".swap").hidden = !item.maybe; // no message can tidy a cupboard
  $(his ? "his" : "yours").append(item);
  for (const id of ["his", "yours"]) $(id).previousElementSibling.hidden = !$("his").children.length || !$(id).children.length;
}

function row({ task, steps, by, amount }) {
  const item = document.createElement("li");
  item.due = [by && `${t("Due")}: ${by}`, amount].filter(Boolean).join(" · ");
  const line = Object.assign(document.createElement("div"), { className: "row" });
  const tick = Object.assign(document.createElement("input"), { type: "checkbox", checked: true });
  const name = Object.assign(document.createElement("input"), { type: "text", value: task, maxLength: 120 });
  const label = () => tick.setAttribute("aria-label", name.value);
  label();
  name.setAttribute("aria-label", t("The task"));
  name.addEventListener("input", label);
  const list = document.createElement("ul");
  list.append(
    ...steps.map((step) => {
      const one = document.createElement("li");
      one.append(
        Object.assign(document.createElement("span"), { textContent: step }),
        remove(`${t("Delete")}: ${step}`, () => {
          one.remove();
          name.focus();
        }),
      );
      return one;
    }),
  );
  const swap = Object.assign(document.createElement("button"), { type: "button", className: "swap" });
  swap.addEventListener("click", () => {
    give(item, !item.his);
    swap.focus();
  });
  line.append(tick, name, remove(t("Delete"), () => {
    item.remove();
    ($("heard").querySelector("input") ?? $("say-again")).focus();
    for (const id of ["his", "yours"]) $(id).previousElementSibling.hidden = !$("his").children.length || !$(id).children.length;
  }));
  item.append(line, ...(item.due ? [Object.assign(document.createElement("p"), { className: "due", textContent: item.due })] : []), list, swap);
  return item;
}

function approve(tasks, retry) {
  again = retry?.go ?? record;
  $("say-again").textContent = retry?.label ?? t("Say it again");
  empty();
  for (const one of tasks) give(Object.assign(row(one), { maybe: one.his || one.maybe }), one.his === true);
  view("approve");
  $("looks-good").focus();
}

function empty() {
  for (const id of ["his", "yours"]) $(id).replaceChildren();
}

function close() {
  view("form");
  empty();
  $("mic").focus();
}

function keep() {
  const items = [...$("his").children, ...$("yours").children];
  const isTicked = (item) => item.querySelector("[type=checkbox]").checked;
  // They said these too, so a message has to be told to leave them out.
  const left = items.filter((item) => !isTicked(item)).map((item) => item.querySelector("[type=text]").value.trim()).filter(Boolean);
  const ticked = items
    .filter(isTicked)
    .map((item) => ({ task: item.querySelector("[type=text]").value.trim(), steps: [...item.querySelectorAll("li span")].map((step) => step.textContent), due: item.due, his: item.his }))
    .filter(({ task }) => task);
  if (!ticked.length) return close();
  const added = addWaiting(ticked);
  page.showNotes();
  close();
  const isHis = (note) => ticked.some((one) => one.his && one.task === note.task);
  void write(added.filter(isHis), [...added.map((one) => one.task), ...left], added.filter((note) => !isHis(note)));
}

/** His part first, one message at a time. Then theirs. */
async function write([note, ...rest], all, yours) {
  if (!note) return choose(yours);
  view("message");
  await showMessage(note, words || (note.steps?.[0] ?? ""), all.filter((task) => task !== note.task), (sent) => {
    if (sent) page.sent(note);
    void write(rest, all, yours);
  });
}

/** Back to a message they left for later. A list still being made or checked comes first, and so does this message if it's open. */
export function writeAgain(note) {
  if (page.busy()) return;
  if (!$("counting").hidden) return $("counting").scrollIntoView({ block: "center" });
  if (!$("approve").hidden) return $("looks-good").focus();
  if (!$("message").hidden && $("message-title").textContent === note.task) return $("message-title").focus();
  restart();
  words = "";
  void write([note], [], []);
}

/** A task they typed. It is kept like one from a voice note, so "Not now" doesn't lose it. */
function writeTyped() {
  const task = $("task").value.trim();
  if (!task) return $("task").focus();
  if (page.busy()) return;
  const old = forTask(task);
  // Notes count "pay $50" and "pay £50" as one task. With a number in it, other words may mean another amount, so the old step and date go.
  const other = old && old.task !== task && /[\p{N}\p{Sc}]/u.test(old.task + task);
  const change = { task, his: true, ...(other && { steps: [], due: undefined }) };
  if (old) update(old.id, change);
  const note = old ? { ...old, ...change } : addWaiting([{ steps: [], ...change }])[0];
  const saved = notes().find(({ id }) => id === note.id);
  if (saved?.his && saved.task === task) $("task").value = ""; // it stays in the box when it can't be saved
  page.showNotes();
  writeAgain(note);
}

function choose(added) {
  words = "";
  if (!added.length) {
    view("form");
    return $("mic").focus();
  }
  view("form");
  // The first one is ready in the box either way, in case the call can't start.
  $("task").value = added[0].task;
  if (added.length === 1) return $("go").focus();
  $("pick").querySelector(".buttons").replaceChildren(
    ...added.map((note, n) => {
      const button = Object.assign(document.createElement("button"), { type: "button", textContent: note.task, className: n ? "plain" : "" });
      button.addEventListener("click", () => {
        view("form");
        $("task").value = note.task;
        page.begin(note.task);
      });
      return button;
    }),
  );
  view("pick");
  $("pick").querySelector("button").focus();
}

export function setUpPlan(lent) {
  page = lent;
  setUpMessage();
  $("write").addEventListener("click", writeTyped);
  if (!window.AudioWorkletNode || !navigator.mediaDevices?.getUserMedia) return;
  $("mic").hidden = false;
  $("mic").addEventListener("click", () => (recording ? recording.stop?.() : void record()));
  $("approve").addEventListener("submit", (event) => {
    event.preventDefault();
    keep();
  });
  $("say-again").addEventListener("click", () => {
    close();
    void again();
  });
  $("drop").addEventListener("click", close);
  $("not-now").addEventListener("click", () => {
    view("form");
    $("mic").focus();
  });
}
