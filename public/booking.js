// The call you asked for: booking it, the ringing screen, and putting it off.
import { askToRing } from "./push.js";

const $ = (id) => document.getElementById(id);
const KEY = "stay-on-the-line.booking";
const CALLING = { en: "Narada is calling", kn: "ನಾರದ ಕಾಲ್ ಮಾಡ್ತಿದ್ದಾರೆ" };
let page; // what app.js lends us: { start, show, problem, busy }
const READY = { message: "The squirrel has started a draft for you.", outline: "The squirrel has started an outline for you.", hands: "The squirrel has made a short plan for you." };
let booking; // { id, task, at, language, reaches, prepared, step }
let tone;

function keep(next) {
  booking = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    // It still works until the page is closed.
  }
  $("book").hidden = Boolean(next);
  $("booked").hidden = !next;
  if (!next) return;
  const time = new Date(next.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  $("booked-text").textContent = `I'll ring you at ${time} about: ${next.task}`;
  $("booked-ready").textContent = READY[next.prepared?.kind] ?? "";
  $("booked-how").textContent = next.reaches ? "" : "Notifications are off, so keep this page open.";
}

const post = (action, body) => fetch(`/bookings/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** The next time the clock shows this, today or tomorrow. */
function next(clock) {
  const [hours, minutes] = clock.split(":").map(Number);
  const at = new Date();
  at.setHours(hours, minutes, 0, 0);
  if (at.getTime() + 60_000 <= Date.now()) at.setDate(at.getDate() + 1);
  return at.getTime();
}

/** The squirrel usually needs a few seconds. */
async function waitForSquirrel(id) {
  for (let n = 0; n < 15; n++) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    if (booking?.id !== id || booking.prepared) return;
    const answer = await post("see", { id }).catch(() => undefined);
    const now = answer?.ok ? await answer.json() : undefined;
    if (now?.prepared && booking?.id === id) return keep({ ...booking, prepared: now.prepared });
  }
}

export async function bookingFor(task, clock, language) {
  page.problem("");
  $("later").disabled = true;
  try {
    const address = await askToRing().catch(() => undefined);
    const at = next(clock);
    const answer = await post("add", { task, at, language, address });
    if (answer.status === 429) return page.problem("That's as many rings as I can keep for now. Cancel one, or try again later.");
    if (!answer.ok) throw new Error();
    keep({ id: (await answer.json()).id, task, at, language, reaches: Boolean(address) });
    void waitForSquirrel(booking.id);
  } catch {
    page.problem("I couldn't set that up. Please try again.");
  } finally {
    $("later").disabled = false;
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
  $("caller").textContent = CALLING[booking.language] ?? CALLING.en;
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

const givenUp = () => {
  keep(undefined);
  stopRinging();
  page.problem("I'll stop ringing for today. That's okay. Press Call now whenever you're ready.");
};

/** Asks the server what's happening, once the time has come. `tapped` means they came from the notification. */
async function look(tapped = false) {
  if (!booking || page.busy() || (!tapped && Date.now() < booking.at)) return;
  const { id } = booking;
  const answer = await post("see", { id }).catch(() => undefined);
  if (!answer || booking?.id !== id || page.busy()) return;
  if (answer.status === 404) return tapped ? ringing() : givenUp();
  if (!answer.ok) return;
  const now = await answer.json();
  keep({ ...booking, at: now.at, prepared: now.prepared, step: now.step });
  if (now.ringing || tapped) ringing(now.step);
  else if (now.at > Date.now()) stopRinging();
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
  $("answer").addEventListener("click", async () => {
    hush();
    const { id, task, language, prepared, step } = booking;
    $("language").value = language;
    // After a dodge, start from the smaller step. The last ring has no step of its own.
    const first = prepared && (step === prepared.first ? prepared.first : prepared.smaller);
    if (!(await page.start(task, undefined, prepared && { ...prepared, first }))) return;
    keep(undefined);
    void post("remove", { id }).catch(() => {});
  });
  $("snooze").addEventListener("click", async () => {
    hush();
    const answer = await post("later", { id: booking.id }).catch(() => undefined);
    if (!answer) return page.problem("I couldn't reach the server. Please try again.");
    if (answer.status === 404) return givenUp();
    keep({ ...booking, at: (await answer.json()).at });
    page.show("start");
  });
  $("cancel").addEventListener("click", async () => {
    const answer = await post("remove", { id: booking.id }).catch(() => undefined);
    if (answer?.ok) keep(undefined);
    else page.problem("I couldn't cancel that. Please try again.");
  });
  navigator.serviceWorker?.addEventListener("message", ({ data }) => data === "tapped" && void look(true));
  setInterval(() => void look(), 2000);
  if (new URLSearchParams(location.search).has("ring")) {
    history.replaceState(null, "", "/");
    void look(true);
  }
}
