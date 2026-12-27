// A photo of a letter, a bill or handwritten notes, turned into tasks to check. The photo is never kept here.
import { begin } from "./plan.js";
import { language, t } from "./words.js";

const $ = (id) => document.getElementById(id);
const LONGEST = 2000; // px. Enough to read small print, and quick to send.

/** Drawn again as a smaller JPEG, which also leaves out hidden details such as where it was taken. */
async function shrink(file) {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) });
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#fff"; // instead of black where a PNG is see-through
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/jpeg", 0.85));
}

async function read(file) {
  const finish = begin(t("Reading it…"));
  try {
    const response = await fetch(`/paper?language=${language}`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: await shrink(file) });
    if (response.status === 429) return finish(t("That's enough photos for today. You can still type your task."));
    if (!response.ok) throw new Error(`${response.status}`);
    const { tasks } = await response.json();
    if (!tasks.length) return finish(t("I couldn't find anything for you to do on that page. Try a closer, clearer photo?"));
    finish("", tasks, { label: $("photo").hasAttribute("capture") ? t("Take a photo") : t("Choose a photo"), go: () => $("photo").click() });
  } catch {
    finish(t("I couldn't read that photo. Please try again."));
  }
}

export function setUpPaper(busy) {
  const note = (open) => {
    $("photo-note").hidden = !open;
    $("snap").setAttribute("aria-expanded", String(open));
  };
  // "image/*" alone opens the saved photos on newer Android phones. Only `capture` opens the camera, and computers ignore it.
  const get = (camera) => {
    note(false);
    $("photo").toggleAttribute("capture", camera);
    if (camera) $("photo").setAttribute("capture", "environment");
    $("photo").click();
  };
  $("snap").hidden = false;
  $("take").hidden = !matchMedia("(any-pointer: coarse)").matches;
  $("snap").addEventListener("click", () => {
    if (busy()) return;
    note($("photo-note").hidden);
    if (!$("photo-note").hidden) $($("take").hidden ? "choose" : "take").focus();
  });
  $("take").addEventListener("click", () => get(true));
  $("choose").addEventListener("click", () => get(false));
  $("photo").addEventListener("change", () => {
    const [file] = $("photo").files;
    $("photo").value = ""; // so the same photo can be picked again
    if (file && !busy()) void read(file);
  });
}
