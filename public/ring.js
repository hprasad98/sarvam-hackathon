import { askToRing, canRing } from "./push.js";

const $ = (id) => document.getElementById(id);
const say = (text) => ($("status").textContent = text);

async function showRings() {
  const saved = await (await caches.open("ring-test")).match("/ring/results");
  const rings = saved ? await saved.json() : [];
  $("rings").replaceChildren(
    ...rings.map(({ ring, late }) => {
      const row = document.createElement("li");
      const name = document.createElement("strong");
      name.textContent = `Ring ${ring}`;
      row.append(name, `${late} seconds late`);
      return row;
    }),
  );
  if (rings.length) say(`${rings.length} of 5 arrived. ${rings.filter(({ late }) => late <= 60).length} came within a minute.`);
}

async function begin() {
  const address = await askToRing();
  if (!address) return say("Notifications are blocked. Allow them for this site in your browser's settings, then try again.");
  await caches.delete("ring-test");
  const answer = await fetch("/ring/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(address) });
  if (!answer.ok) return say("I couldn't start the test. Please try again in a few minutes.");
  $("rings").replaceChildren();
  say("Started. Lock your phone now. The first ring comes in one minute.");
}

if (!canRing) {
  $("begin").disabled = true;
  say("This browser can't ring you here. On an iPhone, use Share, then Add to Home Screen, and open it from there.");
} else {
  navigator.serviceWorker.register("/sw.js").catch(() => say("I couldn't set up ringing in this browser."));
  navigator.serviceWorker.addEventListener("message", () => void showRings());
  document.addEventListener("visibilitychange", () => void (document.hidden || showRings()));
  $("begin").addEventListener("click", async () => {
    $("begin").disabled = true;
    say("Setting up…");
    await begin().catch(() => say("I couldn't set up ringing in this browser."));
    $("begin").disabled = false;
  });
  void showRings();
}
