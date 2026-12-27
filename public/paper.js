// A photo of a letter, a bill or handwritten notes, turned into tasks to check. The photo is never kept here.
import { begin, onCancel, restart } from "./plan.js";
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

/** `again` is the button that gets another photo. */
async function read(file, again) {
  const finish = begin(t("Reading it…"));
  try {
    const response = await fetch(`/paper?language=${language}`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: await shrink(file) });
    if (response.status === 429) return finish(t("That's enough photos for today. You can still type your task."));
    if (!response.ok) throw new Error(`${response.status}`);
    const { tasks } = await response.json();
    if (!tasks.length) return finish(t("I couldn't find anything for you to do on that page. Try a closer, clearer photo?"));
    finish("", tasks, again);
  } catch {
    finish(t("I couldn't read that photo. Please try again."));
  }
}

/** Phones have a camera app that a page can open. Newer iPads say they are Macs. */
const onPhone = /Android|iPhone|iPad/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1);

export function setUpPaper(busy) {
  let stream; // the computer's camera, only while its picture shows
  let turn = 0;
  const close = () => {
    turn++;
    stream?.getTracks().forEach((track) => track.stop());
    stream = undefined;
    $("camera").srcObject = null;
    $("camera").hidden = true;
    $("take").disabled = false;
    $("photo-note").hidden = true;
    $("snap").setAttribute("aria-expanded", "false");
  };
  const open = () => {
    $("photo-note").hidden = false;
    $("snap").setAttribute("aria-expanded", "true");
  };
  // "image/*" alone opens the saved photos on newer Android phones. Only `capture` opens the camera, and computers ignore it.
  const pick = (camera) => {
    close();
    if (camera) $("photo").setAttribute("capture", "environment");
    else $("photo").removeAttribute("capture");
    $("photo").click();
  };
  /** A computer has no camera app to open, so its picture shows here. */
  const look = async () => {
    restart();
    open();
    const now = turn;
    $("take").disabled = true;
    const mine = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } } }).catch(() => undefined);
    if (now !== turn) return mine?.getTracks().forEach((track) => track.stop());
    $("take").disabled = false;
    if (!mine) {
      $("said").textContent = t("I couldn't open the camera. You can choose a photo instead.");
      return $("choose").focus();
    }
    stream = mine;
    $("camera").srcObject = mine;
    $("camera").hidden = false;
    await $("camera").play().catch(() => {});
    $("take").focus();
  };
  const shoot = () => {
    const video = $("camera");
    if (!video.videoWidth) return; // no picture yet
    const canvas = Object.assign(document.createElement("canvas"), { width: video.videoWidth, height: video.videoHeight });
    canvas.getContext("2d").drawImage(video, 0, 0);
    close();
    void read(canvas, { label: t("Take a photo"), go: look });
  };
  onCancel(close);
  $("snap").hidden = false;
  $("take").hidden = !onPhone;
  if (!onPhone) void navigator.mediaDevices?.enumerateDevices().then((all) => ($("take").hidden = !all.some((one) => one.kind === "videoinput")), () => {});
  $("snap").addEventListener("click", () => {
    if (busy()) return;
    if (!$("photo-note").hidden) return close();
    open();
    $($("take").hidden ? "choose" : "take").focus();
  });
  $("take").addEventListener("click", () => {
    if (busy()) return;
    if (onPhone) pick(true);
    else if (stream) shoot();
    else void look();
  });
  $("choose").addEventListener("click", () => pick(false));
  $("photo").addEventListener("change", () => {
    const [file] = $("photo").files;
    const camera = $("photo").hasAttribute("capture");
    $("photo").value = ""; // so the same photo can be picked again
    if (file && !busy()) void read(file, { label: camera ? t("Take a photo") : t("Choose a photo"), go: () => pick(camera) });
  });
}
