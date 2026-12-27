// His part: he writes a message, the person checks it and sends it from their own WhatsApp or email. Nothing is sent from here.
import { LANGUAGES, language, t } from "./words.js";

const $ = (id) => document.getElementById(id);
let turn = 0; // goes up to drop whatever is still on its way
let shown; // { note, done }
let ready = false; // the translation belongs to the words above it

async function ask(path, body) {
  const response = await fetch(`/message/${path}?language=${language}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`${response.status}`);
  return response.json();
}

const mine = () => $("message-text").value.trim();
const theirs = () => ($("message-to").value === language ? mine() : $("message-theirs").value.trim());

/** Sending opens only when there is something to send, and no blanks are left in it. */
function links() {
  const text = theirs();
  const blanks = /_{2,}/.test(mine()) || /_{2,}/.test(text);
  const same = $("message-to").value === language;
  $("message-blanks").hidden = !blanks;
  $("message-theirs").hidden = $("message-back").hidden = same || !ready;
  $("message-sent").hidden = blanks; // it can't have gone out yet
  $("message-send").hidden = !text || blanks || !(same || ready);
  $("message-whatsapp").href = `https://wa.me/?text=${encodeURIComponent(text)}`;
  $("message-email").href = `mailto:?body=${encodeURIComponent(text.replace(/\n/g, "\r\n"))}`;
}

async function inTheirs() {
  const now = ++turn;
  const to = $("message-to").value;
  ready = false;
  $("message-said").textContent = "";
  links();
  // Blanks come first, so nothing is translated twice.
  if (to === language || !mine() || /_{2,}/.test(mine())) return;
  $("message-said").textContent = t("Translating…");
  try {
    const { text, back } = await ask("translate", { text: mine(), to });
    if (now !== turn) return;
    $("message-theirs").value = text;
    $("message-back").textContent = `${t("What it says")}: ${back}`;
    $("message-theirs").lang = to;
    ready = true;
    $("message-said").textContent = "";
  } catch (error) {
    if (now !== turn) return;
    $("message-said").textContent = error.message === "429" ? t("That's enough messages for today. You can still write your own.") : t("I couldn't translate that. Please try again.");
  }
  links();
}

/** Shows one message. Calls back with true when they say it's sent. */
export async function showMessage(note, said, others, done) {
  const now = ++turn;
  shown = { note, done };
  ready = false;
  $("message-title").textContent = note.task;
  $("message-text").value = "";
  $("message-text").disabled = true;
  $("message-to").value = language;
  $("message-to").disabled = true; // changing it now would drop what is being written
  $("message-said").textContent = t("Writing it…");
  links();
  $("message-title").focus();
  let text = "";
  let problem = "";
  try {
    ({ text } = await ask("write", { task: note.task, said: [said, note.due].filter(Boolean).join(". "), others }));
    if (!text) problem = t("I couldn't write this one well. Please write it yourself.");
  } catch (error) {
    problem = error.message === "429" ? t("That's enough messages for today. You can still write your own.") : t("I couldn't write this one well. Please write it yourself.");
  }
  if (now !== turn) return;
  $("message-text").disabled = $("message-to").disabled = false;
  $("message-text").value = text;
  $("message-said").textContent = problem;
  links();
}

/** A call or a ring comes first. */
export function dropMessage() {
  turn++;
  shown = undefined;
}

export function setUpMessage() {
  $("message-to").append(...Object.entries(LANGUAGES).map(([code, name]) => Object.assign(new Option(name, code), { lang: code })));
  $("message-text").lang = language;
  $("message-text").addEventListener("input", () => {
    turn++;
    ready = false;
    links();
  });
  $("message-text").addEventListener("change", () => void inTheirs());
  $("message-theirs").addEventListener("input", () => {
    links();
    $("message-back").hidden = true; // it no longer matches
  });
  $("message-to").addEventListener("change", () => void inTheirs());
  $("message-copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(theirs());
      $("message-said").textContent = t("Copied");
    } catch {
      ($("message-theirs").hidden ? $("message-text") : $("message-theirs")).select();
    }
  });
  for (const [id, sent] of [["message-sent", true], ["message-later", false]])
    $(id).addEventListener("click", () => {
      const { done } = shown ?? {};
      dropMessage();
      done?.(sent);
    });
}
