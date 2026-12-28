// The call you asked for: booking it, the ringing screen, and putting it off.
import { addWaiting, forTask, same } from "./notes.js";
import { askToRing } from "./push.js";
import { language as pageLanguage, t } from "./words.js";

const $ = (id) => document.getElementById(id);
const KEY = "stay-on-the-line.booking";
let page; // what app.js lends us: { start, show, problem, busy, showNotes }
const READY = { message: t("I've started a draft for you."), outline: t("I've started an outline for you."), hands: t("I've made a short plan for you.") };
let booking; // { id, task, at, language, reaches, prepared, step }
let tone;
let sending; // { task, stop, dropped }: one booking goes out at a time, or the last answer would hide the others
let bookedAt = -Infinity;
export const justBooked = () => performance.now() - bookedAt < 1000;

const shown = (at) => at.toLocaleTimeString(pageLanguage === "od" ? "or" : pageLanguage === "en" ? [] : pageLanguage, { hour: "numeric", minute: "2-digit" });
const choice = () => $("book").querySelector(":checked").value;
const LABELS = { 0: t("Call me now"), 5: t("Call me in 5 minutes"), 10: t("Call me in 10 minutes"), 60: t("Call me in an hour"), 1440: t("Call me tomorrow") };

/** The big button always says what it will do. */
function showChoice() {
  const other = choice() === "other";
  $("when").hidden = !other;
  $("go").querySelector("span").textContent = other ? t("Call me at {time}", { time: $("when").value ? shown(new Date(next($("when").value))) : "…" }) : LABELS[choice()];
  $("go").querySelector("use").setAttribute("href", choice() === "0" ? "#i-phone" : "#i-clock");
}

/** Each task starts from "Now", so a time chosen for the last one isn't used by mistake. */
export function chooseNow() {
  $("now").checked = true;
  showChoice();
}

/** When the big button should call: 0 for now, or nothing while the time box is empty. */
export function chosenTime() {
  if (choice() !== "other") return Number(choice()) && after(Number(choice()));
  return $("when").reportValidity() ? next($("when").value) : undefined;
}

/** A day is the same time tomorrow, even when the clocks change. */
export function after(minutes, now = Date.now()) {
  if (minutes !== 1440) return now + minutes * 60_000;
  const at = new Date(now);
  at.setDate(at.getDate() + 1);
  return at.getTime();
}

function keep(next) {
  booking = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    // It still works until the page is closed.
  }
  $("book").hidden = Boolean(next);
  chooseNow();
  $("booked").hidden = !next;
  if (!next) return;
  $("callback").hidden = true;
  $("again-tomorrow").hidden = true;
  const at = new Date(next.at);
  const time = shown(at);
  const today = at.getDate() === new Date().getDate();
  $("booked-text").textContent = `${today ? t("I'll call you at {time}", { time }) : t("I'll call you tomorrow at {time}", { time })}: ${next.task}`;
  $("booked-ready").textContent = READY[next.prepared?.kind] ?? "";
  $("booked-how").textContent = next.reaches ? "" : t("Keep this page open or I can't ring you. Notifications are off.");
}

const SECONDS = 15; // then a request counts as lost
/** Reads the whole answer before the time is up, so half of one counts as lost too. */
async function post(action, body, stop = new AbortController()) {
  setTimeout(() => stop.abort(), SECONDS * 1000); // once the answer is in, this does nothing
  const answer = await fetch(`/bookings/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: stop.signal, keepalive: action === "remove" });
  return { ok: answer.ok, status: answer.status, body: answer.ok && action !== "remove" ? await answer.json() : {} };
}

/** Makes sure he doesn't ring for this one, even when the network is bad. */
async function takeBack(id) {
  for (let n = 0; n < 3; n++) {
    if (n) await new Promise((resolve) => setTimeout(resolve, 5000));
    if ((await post("remove", { id }).catch(() => undefined))?.ok) return;
  }
}

/** The page picks the secret name, so it can take back a booking whose answer never came. */
const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replaceAll("+", "-").replaceAll("/", "_");

/** The next time the clock shows this, today or tomorrow. */
export function next(clock) {
  const [hours, minutes] = clock.split(":").map(Number);
  const at = new Date();
  at.setHours(hours, minutes, 0, 0);
  if (at.getTime() + 60_000 <= Date.now()) at.setDate(at.getDate() + 1);
  return at.getTime();
}

/** When a call asked for out loud should ring. "At 4" means whichever 4 comes next. */
export function toTime(when, now = Date.now()) {
  if (when.minutes) return now + when.minutes * 60_000;
  const [hours, minutes] = when.clock.split(":").map(Number);
  const at = new Date(now);
  if (when.tomorrow) at.setDate(at.getDate() + 1);
  at.setHours(when.either && when.tomorrow && hours < 7 ? hours + 12 : when.either ? hours % 12 : hours, minutes, 0, 0);
  while (at.getTime() <= now) at.setHours(at.getHours() + (when.either ? 12 : 24));
  return at.getTime();
}

/** Books a call asked for during a call. The answer tells him what to say. */
export async function bookByVoice(when, task) {
  const old = booking;
  if (old && old.task !== task) return {}; // one call is kept at a time
  const at = toTime(when);
  if (!(await bookCall({ task, at, language: pageLanguage, ask: false, seconds: 5 }))) return {}; // after 6 he says he couldn't, in server.ts
  if (old) void takeBack(old.id);
  const time = new Date(at);
  return { time: `${time.getHours() % 12 || 12}:${String(time.getMinutes()).padStart(2, "0")}`, reaches: booking.reaches };
}

/** The task is finished, so its call isn't needed any more. */
export function dropCallFor(task) {
  if (sending && same(sending.task) === same(task)) {
    sending.dropped = true;
    sending.stop.abort();
  }
  if (!booking || same(booking.task) !== same(task)) return;
  void takeBack(booking.id);
  keep(undefined);
}

/** Preparing usually takes a few seconds. */
async function waitUntilReady(id) {
  for (let n = 0; n < 15; n++) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    if (booking?.id !== id || booking.prepared) return;
    const answer = await post("see", { id }).catch(() => undefined);
    const now = answer?.ok ? answer.body : undefined;
    if (now?.prepared && booking?.id === id) return keep({ ...booking, prepared: now.prepared });
  }
}

/** `left` is what the person still has to do, when this is a call-back. `seconds` is the longest all of it may take. */
export async function bookCall({ task, at, language, left, ask = true, seconds }) {
  const buttons = [$("yes-tomorrow"), ...$("callback").querySelectorAll("button")];
  if (sending) return;
  const id = newId();
  const mine = (sending = { task, stop: new AbortController(), dropped: false });
  const { signal } = mine.stop;
  if (seconds) setTimeout(() => mine.stop.abort(), seconds * 1000);
  page.problem("");
  for (const button of buttons) button.disabled = true;
  try {
    const stopped = new Promise((resolve) => signal.addEventListener("abort", () => resolve(undefined)));
    const address = await Promise.race([askToRing(ask).catch(() => undefined), stopped]);
    signal.throwIfAborted();
    const answer = await post("add", { id, task, at, language, address, left }, mine.stop);
    if (answer.status === 429) return page.problem(t("That's as many rings as I can keep for now. Cancel one, or try again later."));
    if (!answer.ok) throw new Error();
    signal.throwIfAborted();
    // Right after an update the page can be newer than the server, which then picks the name itself.
    keep({ id: answer.body.id ?? id, task, at, language, reaches: Boolean(address) });
    bookedAt = performance.now();
    void waitUntilReady(booking.id);
    return true;
  } catch {
    void takeBack(id);
    if (!mine.dropped) page.problem(t("I couldn't set that up. Please try again."));
  } finally {
    sending = undefined;
    for (const button of buttons) button.disabled = false;
  }
}

/** Two short tones, like a phone. Silent if the browser hasn't had a tap on this page yet. */
function ringTone() {
  if (tone) return;
  const context = new AudioContext();
  const volume = context.createGain();
  volume.gain.value = 0;
  volume.connect(context.destination);
  for (const pitch of [440, 480]) {
    const sound = context.createOscillator();
    sound.frequency.value = pitch;
    sound.connect(volume);
    sound.start();
  }
  const ring = () => {
    for (const [after, level] of [[0, 0.12], [0.4, 0], [0.6, 0.12], [1, 0]]) volume.gain.setTargetAtTime(level, context.currentTime + after, 0.01);
  };
  ring();
  tone = { context, timer: setInterval(ring, 2600) };
}

function hush() {
  clearInterval(tone?.timer);
  void tone?.context.close();
  tone = undefined;
}

function ringing(step = "") {
  $("caller").textContent = t("Jambavan is calling");
  $("about").textContent = booking.task;
  $("step").textContent = step;
  if (!$("ringing").hidden) return;
  page.problem("");
  page.show("ringing");
  ringTone();
  $("answer").focus();
}

function stopRinging() {
  hush();
  if (!$("ringing").hidden) page.show("start");
}

/** The rings are over, but the task isn't. It stays under "What I remember", and in the box if that is empty. */
function letGo() {
  if (!booking) return; // a second tap
  const { task, prepared } = booking;
  if (!forTask(task)) addWaiting([{ task, steps: prepared ? [...new Set([prepared.first, prepared.smaller])] : [] }]);
  if (!$("task").value.trim()) $("task").value = task;
  page.showNotes();
  keep(undefined);
}

const givenUp = () => {
  letGo();
  stopRinging();
  page.problem(t("I'll stop ringing for today. That's okay. Press Call me now whenever you're ready."));
};

/** Asks the server what's happening, once the time has come. `tapped` means they came from the notification. */
async function look(tapped = false) {
  if (!booking || page.busy() || (!tapped && Date.now() < booking.at)) return;
  const asked = booking; // any change to it makes the answer out of date
  const answer = await post("see", { id: asked.id }).catch(() => undefined);
  if (!answer || booking !== asked || page.busy()) return;
  if (answer.status === 404) return tapped ? ringing() : givenUp();
  if (!answer.ok) return;
  const now = answer.body;
  if (booking !== asked || page.busy()) return;
  keep({ ...booking, at: now.at, prepared: now.prepared, step: now.step });
  if (now.ringing || tapped) ringing(now.step);
  else if (now.at > Date.now()) stopRinging();
}

/** All lines were busy, or the call never started. He tries again later, like after a dodge. */
async function tryLater(id) {
  keep({ ...booking, at: Date.now() + 60_000 });
  const answer = await post("later", { id }).catch(() => undefined);
  const at = answer?.ok ? answer.body.at : undefined;
  if (booking?.id !== id) return; // cancelled meanwhile
  if (at) keep({ ...booking, at });
  else if (answer?.status === 404) letGo();
}

export function setUpBooking(lent) {
  page = lent;
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    // Nothing saved, or storage is off.
  }
  keep(saved ?? undefined);
  $("book").addEventListener("change", (event) => {
    if (event.target.value === "other" && !$("when").value) {
      // An empty box says "--:--", so it starts about an hour from now, on the next five minutes.
      const soon = new Date(Math.ceil((Date.now() + 60 * 60_000) / 300_000) * 300_000);
      $("when").value = `${String(soon.getHours()).padStart(2, "0")}:${String(soon.getMinutes()).padStart(2, "0")}`;
    }
    showChoice();
  });
  $("when").addEventListener("input", showChoice);
  $("answer").addEventListener("click", async () => {
    hush();
    const { id, task, language, prepared, step } = booking;
    $("language").value = language;
    // After a dodge, start from the smaller step. The last ring has no step of its own.
    const first = prepared && (step === prepared.first ? prepared.first : prepared.smaller);
    const call = await page.start(task, undefined, prepared && { ...prepared, first });
    if (!call) return;
    call.onSettled = (pickedUp) => {
      if (booking?.id !== id) return;
      if (!pickedUp) return void tryLater(id);
      keep(undefined);
      void takeBack(id);
    };
  });
  $("snooze").addEventListener("click", async () => {
    hush();
    const answer = await post("later", { id: booking.id }).catch(() => undefined);
    if (answer?.status === 404) return givenUp();
    if (!answer?.ok) return page.problem(t("I couldn't reach the server. Please try again."));
    keep({ ...booking, at: answer.body.at });
    page.show("start");
  });
  $("cancel").addEventListener("click", async () => {
    const answer = await post("remove", { id: booking.id }).catch(() => undefined);
    if (answer?.ok) keep(undefined);
    else page.problem(t("I couldn't cancel that. Please try again."));
  });
  navigator.serviceWorker?.addEventListener("message", ({ data }) => data === "tapped" && void look(true));
  setInterval(() => void look(), 2000);
  if (new URLSearchParams(location.search).has("ring")) {
    history.replaceState(null, "", "/");
    void look(true);
  }
}
