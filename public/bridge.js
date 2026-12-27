// The bridge: one stone for each finished task, a pebble for part of one. Nothing ever takes a stone away. Lives only in this browser.
import { same } from "./notes.js";
import { t } from "./words.js";

const KEY = "stay-on-the-line.bridge";
const NAMES = "stay-on-the-line.bridge.names";
const LONG = 7;
const SMALLEST = 11; // text on a stone, in px
const PLACES = ["temple", "grove", "mountain"];
const LAND = 450; // when the stone meets the water, in ms. The drop in index.html takes as long.
const SVG = "http://www.w3.org/2000/svg";

const stonesIn = (all) => all.replaceAll("p", "").length;

export function laid() {
  try {
    return (localStorage.getItem(KEY) ?? "").replace(/[^sp]/g, "");
  } catch {
    return "";
  }
}

function keep(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Still shown now, just not kept.
  }
}

/** The names on the last seven stones, oldest first. A stone without one is blank. */
export function names(all = laid()) {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(NAMES) ?? "[]");
  } catch {
    saved = [];
  }
  const kept = (Array.isArray(saved) ? saved : []).slice(-LONG).map((name) => (typeof name === "string" ? name : ""));
  // The newest name belongs to the newest stone. Stones from before names were kept stay blank.
  return [...Array(Math.min(stonesIn(all), LONG)).fill(""), ...kept].slice(kept.length);
}

/** "s" for a finished task, "p" for part of one. */
export function lay(kind, task = "") {
  const before = laid();
  if (kind === "s") keep(NAMES, JSON.stringify([...names(before), task].slice(-LONG)));
  keep(KEY, (before + kind).slice(-1000));
  return before + kind;
}

/** Takes a task's name off its stones. The stones stay. */
export function unname(task) {
  keep(NAMES, JSON.stringify(names().map((name) => (same(name) === same(task) ? "" : name))));
}

export function clearBridge() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(NAMES);
  } catch {
    // Nothing was kept.
  }
}

/** Where a bridge arrives, if the newest piece is its seventh stone. */
export function place(all) {
  const stones = stonesIn(all);
  return all.endsWith("s") && stones % LONG === 0 ? PLACES[(stones / LONG - 1) % PLACES.length] : undefined;
}

/** What to say about the piece just laid. */
export function praise(all) {
  const n = stonesIn(all);
  if (all.endsWith("p")) return t("Part of it is done, and that's a pebble. Finish it and it becomes a stone in your bridge.");
  if (n === 1) return t("That's the first stone in your bridge. Every task you finish adds one.");
  if (place(all) === "temple") return t("Stone {n}. Your bridge has reached a temple by the river.", { n });
  if (place(all) === "grove") return t("Stone {n}. Your bridge has reached a mango grove.", { n });
  if (place(all) === "mountain") return t("Stone {n}. Your bridge has reached a mountain at sunrise.", { n });
  return t("That's stone {n} in your bridge.", { n });
}

/** The small step to show for an unfinished task. */
export const stepFor = (note) => (note.done || note.next ? note.next : note.steps?.[0]) ?? "";

// Sound, made here in the browser. A tap has to allow it, so it is readied as a call starts.
let ear;

export function listen() {
  quiet();
  try {
    ear = new AudioContext();
    ear.resume().catch(() => {});
  } catch {
    ear = undefined; // No sound here. The rest still works.
  }
}

export function quiet() {
  ear?.close().catch(() => {});
  ear = undefined;
}

/** A level that starts loud and dies away. */
function fade(context, at, level, seconds) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(level, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  gain.connect(context.destination);
  return gain;
}

function tone(context, at, from, to, level, seconds) {
  const wave = context.createOscillator();
  wave.frequency.setValueAtTime(from, at);
  wave.frequency.exponentialRampToValueAtTime(to, at + seconds);
  wave.connect(fade(context, at, level, seconds));
  wave.start(at);
  wave.stop(at + seconds);
}

function splashNoise(context, at, level, seconds) {
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * seconds), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = context.createBufferSource();
  noise.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1400;
  filter.Q.value = 0.7;
  noise.connect(filter).connect(fade(context, at, level, seconds));
  noise.start(at);
}

/** Times the sound and the buzz to the landing, and says how long that is from now. */
export function land(kind) {
  const wait = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : LAND;
  const context = ear;
  ear = undefined;
  if (kind === "s") setTimeout(() => navigator.vibrate?.(60), wait);
  if (!context) return wait;
  try {
    context.resume().catch(() => {});
    const at = context.currentTime + wait / 1000;
    if (kind === "s") {
      tone(context, at, 120, 45, 0.6, 0.4);
      tone(context, at, 320, 110, 0.35, 0.14); // the knock, because small phone speakers lose the deep part
      splashNoise(context, at, 0.2, 0.35);
    } else tone(context, at, 420, 190, 0.15, 0.12);
  } catch {
    // Silent then.
  }
  setTimeout(() => context.close().catch(() => {}), wait + 1200);
  return wait;
}

// Drawing.
const make = (tag, className, text = "") => Object.assign(document.createElement(tag), { className, textContent: text });

function draw(name, attributes, ...children) {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  element.append(...children);
  return element;
}

/** A task's own words, in whatever script they are in. */
const words = (className, text) => Object.assign(make("span", className, text), { dir: "auto" });

const water = () => draw("svg", { class: "water", viewBox: "0 0 720 14", preserveAspectRatio: "xMidYMid slice" }, draw("path", { d: `M0 7q10-7 20 0${"t20 0".repeat(35)}` }));

const splash = (attributes = {}) =>
  draw(
    "svg",
    { class: "splash", viewBox: "0 0 100 40", ...attributes },
    draw("path", { d: "M22 34Q10 22 2 24M30 26Q24 10 14 6M70 26Q76 10 86 6M78 34Q90 22 98 24" }),
  );

// The outline of his head and beard in icon.svg, which cuts away the square behind him.
let bears = 0;
const HEAD = "M256 58C300 58 340 70 370 94C404 122 424 168 430 214L450 240L432 252L446 286L424 292L430 326L404 328C378 384 324 414 256 414C188 414 134 384 108 328L82 326L88 292L66 286L80 252L62 240L82 214C88 168 108 122 142 94C172 70 212 58 256 58Z";
const BEARD = "M150 306C140 340 146 366 164 378C160 402 174 420 194 424C200 452 226 474 256 500C286 474 312 452 318 424C338 420 352 402 348 378C366 366 372 340 362 306C340 350 300 350 256 350C212 350 172 350 150 306Z";

/** Jambavan's face from the icon, without its square, so it sits on any colour. */
export function bear(attributes = {}) {
  const id = `bear-cut-${++bears}`; // a hidden drawing can't lend its outline to another
  return draw(
    "svg",
    { viewBox: "0 0 512 512", ...attributes },
    draw("clipPath", { id }, draw("circle", { cx: 122, cy: 118, r: 58 }), draw("circle", { cx: 390, cy: 118, r: 58 }), draw("path", { d: HEAD }), draw("path", { d: BEARD })),
    draw("image", { href: "/icon.svg", width: 512, height: 512, "clip-path": `url(#${id})` }),
  );
}

/** One place in the close view: what lies in the water, and whatever is on top of it. */
function spot(...children) {
  const element = make("div", "spot");
  element.setAttribute("aria-hidden", "true");
  element.append(...children);
  return element;
}

function stone(name, className = "stone") {
  const element = make("div", className);
  element.append(words("name", name));
  return element;
}

/** The next place, glowing: one tap starts that task. */
function onward({ task, step, go }) {
  const button = make("button", "next-stone");
  button.type = "button";
  const label = make("span", "label", t("Next stone"));
  label.prepend(draw("svg", { class: "icon", "aria-hidden": "true" }, draw("use", { href: "#i-phone" })));
  button.append(label, words("name", task), ...(step ? [words("step", step)] : []));
  button.addEventListener("click", go);
  return button;
}

/** Close up: the stone before, the one just laid, and the next place. */
function closeUp(all, task, next) {
  const stones = stonesIn(all);
  const kept = names(all);
  const pebble = all.endsWith("p");
  const bank = () => make("div", "bank");
  const gap = () => spot(make("div", "gap"));
  if (pebble) {
    const before = stones ? stone(kept.at(-1)) : bank();
    return [spot(bear({ class: "walker" }), before), spot(make("div", "pebble"), splash()), next ? onward(next) : gap()];
  }
  const before = stones % LONG === 1 ? bank() : stone(kept.at(-2));
  return [spot(before), spot(bear({ class: "walker hop" }), stone(task, "stone new"), splash()), next ? onward(next) : gap()];
}

// The three places, drawn on a bank whose ground is at 0,0.
const SCENES = {
  temple: () => [
    draw("path", { class: "ink", d: "M-40 0V-44H40V0ZM-32-46V-68H32V-46ZM-24-70V-90H24V-70ZM-16-92V-110H16V-92Z" }),
    draw("path", { class: "trim", d: "M-40-45H40M-32-69H32M-24-91H24M0-116V-146" }),
    draw("circle", { class: "trim peach", cx: 0, cy: -116, r: 7 }),
    draw("path", { class: "trim white", d: "M2-146L26-139L2-130Z" }),
    draw("path", { class: "peach", d: "M-13 0V-20Q0-36 13-20V0Z" }),
    ...[-44, -22, 22, 44].map((x) =>
      draw("g", { transform: `translate(${x} 34)` }, draw("path", { class: "trim white", d: "M0-17Q7-8 0-4Q-7-8 0-17Z" }), draw("path", { class: "ink", d: "M-8-3H8Q6 5 0 5Q-6 5-8-3Z" })),
    ),
  ],
  grove: () =>
    [[-30, 0.75], [30, 0.75], [0, 1.1]].map(([x, size]) =>
      draw(
        "g",
        { transform: `translate(${x} 0) scale(${size})` },
        draw("path", { class: "ink", d: "M-6 0L-4-50H4L6 0Z" }),
        draw("path", { class: "ink edge", d: "M-26-48C-46-52-42-84-22-84C-24-110 20-116 24-90C46-92 48-56 28-50C22-34-18-34-26-48Z" }),
        ...[[-20, -62], [2, -90], [6, -58], [24, -70], [-8, -44]].map(([cx, cy]) => draw("ellipse", { class: "peach", cx, cy, rx: 5, ry: 7, transform: `rotate(24 ${cx} ${cy})` })),
      ),
    ),
  mountain: () => [
    draw("path", { class: "trim", d: "M6-164V-150M-36-147L-26-136M48-147L38-136M-50-113H-36M62-113H48" }),
    draw("circle", { class: "peach edge", cx: 6, cy: -113, r: 30 }),
    draw("path", { class: "ink edge", d: "M-58 0L-18-104L2-66L22-88L56 0Z" }),
    draw("path", { class: "white", d: "M-28-78L-18-104L-6-81L-13-85L-19-76L-23-82Z" }),
    draw("path", { class: "white", d: "M14-79L22-88L27-75L21-78L18-73Z" }),
  ],
};

const boulder = (x, y, className) =>
  draw("g", { class: className }, draw("path", { class: "ink", transform: `translate(${x} ${y})`, d: "M-14 2Q-15-8-5-9Q6-12 12-6Q17 2 11 8Q2 13-8 10Q-13 8-14 2Z" }));

/** The whole bridge, all seven stones, and where it has arrived. */
function shore(where) {
  const at = (n) => [20 + n * 30, 224 - n * 9];
  const [x, y] = at(LONG - 1);
  const svg = draw(
    "svg",
    { class: "shore", viewBox: "0 0 320 244", "aria-hidden": "true" },
    draw("path", { class: "waves", d: "M4 196q10-7 20 0t20 0 20 0M40 168q10-7 20 0t20 0M96 238q10-7 20 0t20 0 20 0" }),
    draw("path", { class: "land", d: "M212 176Q218 164 236 166H322V242H192Q218 220 212 176Z" }),
    draw("g", { transform: "translate(264 168)" }, ...SCENES[where]()),
  );
  for (let n = 0; n < LONG; n++) svg.append(boulder(...at(n), n === LONG - 1 ? "drop" : ""));
  svg.append(splash({ x: x - 30, y: y - 20, width: 60, height: 24 }), draw("g", { class: "walker hop" }, bear({ x: x - 28, y: y - 61, width: 56, height: 56 })));
  return svg;
}

/** Makes the words a little smaller when one of them is too wide for its stone, so it isn't broken in two. */
function fit(words) {
  const text = document.createRange();
  text.selectNodeContents(words);
  const tooWide = () => text.getBoundingClientRect().width > words.getBoundingClientRect().width;
  words.style.overflowWrap = "normal";
  for (let size = parseFloat(getComputedStyle(words).fontSize); tooWide() && size > SMALLEST; size--) words.style.fontSize = `${size - 1}px`;
  words.style.overflowWrap = ""; // a word still too wide may break
}

/** Shows what was just laid. The box must be on screen, so the names can be measured. `next` is the unfinished task to offer: { task, step, go }. */
export function drawBridge(box, all, { task, next }) {
  const where = place(all);
  box.className = where ? "arrived" : "close";
  box.replaceChildren(...(where ? [shore(where), ...(next ? [onward(next)] : [])] : [...closeUp(all, task, next), water()]));
  for (const words of box.querySelectorAll(".name, .step")) fit(words);
}
