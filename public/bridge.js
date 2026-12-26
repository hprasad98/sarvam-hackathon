// The bridge: one stone for each finished task, a pebble for part of one. Nothing ever takes a stone away. Lives only in this browser.
import { t } from "./words.js";

const KEY = "stay-on-the-line.bridge";
const LONG = 7;
const SVG = "http://www.w3.org/2000/svg";

export function laid() {
  try {
    return (localStorage.getItem(KEY) ?? "").replace(/[^sp]/g, "");
  } catch {
    return "";
  }
}

/** "s" for a finished task, "p" for part of one. */
export function lay(kind) {
  const all = laid() + kind;
  try {
    localStorage.setItem(KEY, all.slice(-1000));
  } catch {
    // Still shown now, just not kept.
  }
  return all;
}

export function clearBridge() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}

/** What to say about the piece just laid. */
export function praise(all) {
  const stones = all.replaceAll("p", "").length;
  if (all.endsWith("p")) return t("Part of it is done, and that's a pebble. The stone goes in when you finish.");
  if (stones === 1) return t("That's the first stone in your bridge.");
  if (stones % LONG === 0) return t("Stone {n}. You've built a whole bridge.", { n: stones });
  return t("That's stone {n} in your bridge.", { n: stones });
}

const draw = (name, attributes) => {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
};

/** Seven places across the water. Jambavan stands on the newest stone. */
export function drawBridge(svg, all) {
  const stones = all.replaceAll("p", "").length;
  const filled = stones === 0 ? 0 : ((stones - 1) % LONG) + 1;
  const pebble = all.endsWith("p");
  const x = (n) => 28 + n * 44;
  const y = (n) => 92 - Math.sin(((n + 0.5) / LONG) * Math.PI) * 18;
  svg.replaceChildren(draw("path", { class: "water", d: "M0 124q10-7 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0" }));
  for (let n = 0; n < LONG; n++) {
    const newest = !pebble && n === filled - 1;
    svg.append(draw("rect", { class: n < filled ? (newest ? "stone new" : "stone") : "gap", x: x(n) - 19, y: y(n), width: 38, height: 24, rx: 9 }));
  }
  const at = pebble && filled < LONG ? filled : Math.max(filled - 1, 0);
  if (pebble && filled < LONG) svg.append(draw("circle", { class: "stone new", cx: x(at), cy: y(at) + 14, r: 8 }));
  const bear = Math.max(filled - 1, 0);
  svg.append(draw("image", { class: "walker", href: "/icon.svg", x: x(bear) - 21, y: y(bear) - 46, width: 42, height: 42 }));
}
