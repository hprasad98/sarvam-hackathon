// Usage: node --env-file=.env test/live-call.ts [en|kn]
// A full call against the real Sarvam, using a made-up speaker. Spends a few rupees of credits.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import WebSocket from "ws";
import { speak } from "../src/sarvam.ts";
import { languages } from "../src/language.ts";
import type { ToBrowser } from "../src/call.ts";

const key = process.env.SARVAM_API_KEY ?? "";
const kannada = process.argv[2] === "kn";
const language = kannada ? languages.kn : languages.en;
const PORT = kannada ? "3998" : "3999";
const script: [string, string][] = kannada ? [
  ["ಇದು ಎಲ್ಲಿಂದ ಬಂತು?", "quiet"],
  ["ತುಂಬಾ ಪೇಪರ್ ಇದೆ, ಏನು ಮಾಡ್ಬೇಕು ಗೊತ್ತಾಗ್ತಿಲ್ಲ.", "speak"],
  ["ಜಾಂಬವಂತ, ಎಷ್ಟು ಹೊತ್ತಾಯ್ತು?", "speak"],
  ["ನೀನು ತುಂಬಾ ಸಲ ಚೆಕ್ ಮಾಡ್ತಿದ್ದೀಯಾ.", "speak"],
  ["ಡೆಸ್ಕ್ ಪೂರ್ತಿ ಕ್ಲೀನ್ ಆಯ್ತು, ಮುಗೀತು.", "finish"],
] : [
  ["Where did this even come from?", "quiet"],
  ["I'm stuck. There is just too much paper.", "speak"],
  ["Jambavan, how long have I been doing this?", "speak"],
  ["You're checking on me too much.", "speak"],
  ["That's it, the whole desk is clean.", "finish"],
];
/** The made-up speaker sounds different from Jambavan. */
const speaker = { code: language.code, voice: kannada ? "chaitra_kn_conversation" : "simran_en_customer" };
/** Keeps the made-up speaker's lines on disk, so repeat runs don't pay for them again. */
async function voiceOf(line: string): Promise<Buffer> {
  const file = `.cache/${createHash("sha256").update(speaker.voice + line).digest("hex").slice(0, 16)}.pcm`;
  const kept = await readFile(file).catch(() => undefined);
  if (kept) return kept;
  const sound = await speak(line, speaker, { key }, "linear16");
  await mkdir(".cache", { recursive: true });
  await writeFile(file, sound);
  return sound;
}
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const LEFT = kannada ? "ದೊಡ್ಡ ಕೇಬಲ್ ಎಲ್ಲಾ ಜೋಡಿಸಿದೆ. ಇನ್ನು ಬುಕ್ಸ್ ಮಾತ್ರ ಉಳಿದಿದೆ." : "The big cables are sorted. Only the books are left.";
const CABLE = /cable|ಕೇಬಲ್/i;
const HOW_LONG = /how long|ಎಷ್ಟು ಹೊತ್ತಾ/;
const MINUTE = /minute|ನಿಮಿಷ/i;
const PHONING = /\bcall|\bphone|ಕಾಲ್|ಫೋನ್/i;
const BOOK = /book|ಬುಕ್|ಪುಸ್ತಕ/i;
const [again, ...voices] = await Promise.all([LEFT, ...script.map(([line]) => line)].map(voiceOf));

const spent: number[] = [];
const server = spawn(process.execPath, ["src/server.ts"], { env: { ...process.env, PORT, DATA_DIR: `.cache/live-${PORT}` }, stdio: ["ignore", "pipe", "inherit"] });
await new Promise((resolve) => server.stdout.once("data", resolve));
const socket = new WebSocket(`ws://localhost:${PORT}/call`, { origin: `http://localhost:${PORT}` });
const seen: { at: number; message: ToBrowser | { type: "audio"; bytes: number } }[] = [];
socket.on("message", (data, isBinary) => {
  const message = isBinary ? { type: "audio" as const, bytes: (data as Buffer).length } : (JSON.parse(data.toString()) as ToBrowser);
  seen.push({ at: performance.now(), message });
});
async function waitFor(type: string, from: number, ms = 12_000) {
  const until = performance.now() + ms;
  while (performance.now() < until) {
    const hit = seen.slice(from).find(({ message }) => message.type === type);
    if (hit) return hit;
    await sleep(20);
  }
  return undefined;
}

/** Picks up from a note, says what is left, hangs up, and expects a new note. */
async function secondCall(): Promise<boolean> {
  const line = new WebSocket(`ws://localhost:${PORT}/call`, { origin: `http://localhost:${PORT}` });
  const got: ToBrowser[] = [];
  line.on("message", (data, isBinary) => void (isBinary || got.push(JSON.parse(data.toString()) as ToBrowser)));
  const until = async (type: ToBrowser["type"]) => {
    for (let n = 0; n < 500 && !got.some((m) => m.type === type); n++) await sleep(20);
    return got.find((m) => m.type === type);
  };
  await new Promise((resolve, reject) => line.once("open", resolve).once("error", reject));
  line.send(JSON.stringify({ type: "start", task: "clean my desk", note: { done: "the drawer", next: "the cables" }, language: kannada ? "kn" : "en" }));
  const hello = await until("say");
  line.send(JSON.stringify({ type: "played" }));
  const sound = Buffer.concat([again!, Buffer.alloc(13 * 3200)]);
  for (let at = 0; at < sound.length; at += 3200) {
    line.send(sound.subarray(at, at + 3200));
    await sleep(100);
  }
  for (let n = 0; n < 250 && !got.some((m) => m.type === "heard" && BOOK.test(m.text)); n++) await sleep(20);
  console.log("     second call heard:", got.flatMap((m) => (m.type === "heard" ? [m.text] : [])).join(" / "));
  line.send(JSON.stringify({ type: "end" }));
  const note = await until("note");
  const over = await until("ended");
  if (over?.type === "ended") spent.push(over.cost ?? 0);
  const opened = hello?.type === "say" && CABLE.test(hello.text);
  const kept = note?.type === "note" && CABLE.test(note.done) && BOOK.test(note.next);
  console.log(`${opened ? "ok  " : "MISS"} next call opened with: ${hello?.type === "say" ? hello.text : "nothing"}`);
  console.log(`${kept ? "ok  " : "MISS"} new note: ${JSON.stringify(note)}`);
  return opened && kept;
}

/** Books a ring and waits until it is ready, then answers with something it prepared. */
async function preparedCall(): Promise<boolean> {
  const origin = `http://localhost:${PORT}`;
  const post = async (action: string, body: object) => (await fetch(`${origin}/bookings/${action}`, { method: "POST", headers: { origin }, body: JSON.stringify(body) })).json() as Promise<{ id?: string; prepared?: { first: string } }>;
  const { id } = await post("add", { task: kannada ? "ಪಾತ್ರೆ ತೊಳೆಯೋದು" : "do the dishes", at: Date.now() + 600_000, language: kannada ? "kn" : "en" });
  let made: { first: string } | undefined;
  for (let n = 0; n < 60 && !made; n++) {
    await sleep(500);
    made = (await post("see", { id })).prepared;
  }
  await post("remove", { id });
  console.log(`${made ? "ok  " : "MISS"} prepared: ${made?.first ?? "nothing"}`);
  const line = new WebSocket(`ws://localhost:${PORT}/call`, { origin });
  const first = kannada ? "ಒಂದು ಕಪ್ ಸಿಂಕ್‌ನಲ್ಲಿ ಇಡು" : "Put one cup in the sink";
  const said = await new Promise<string>((resolve, reject) => {
    setTimeout(() => resolve(""), 12_000);
    line.once("error", reject).once("open", () => line.send(JSON.stringify({ type: "start", task: "do the dishes", language: kannada ? "kn" : "en", prepared: { kind: "hands", first, smaller: "Touch the tap", lines: ["Fill the sink", "Wash the cups", "Wash the plates"] }, wins: [kannada ? "ಬಟ್ಟೆ ಮಡಚೋದು" : "fold the laundry"] })));
    line.on("message", (data, isBinary) => {
      const message = isBinary ? undefined : (JSON.parse(data.toString()) as ToBrowser);
      if (message?.type === "say") resolve(message.text);
    });
  });
  line.close();
  const right = /\bcup|ಕಪ್/i.test(said) && /laundry|fold|ಬಟ್ಟೆ/i.test(said);
  console.log(`${right ? "ok  " : "MISS"} call opened with a true win and the prepared step: ${said}`);
  return Boolean(made) && right;
}

/** Mutters twice about something going wrong, never asking for help, then says yes to the offer. */
async function watchedCall(): Promise<boolean> {
  const mutters = kannada ? ["ಛೇ, ಮತ್ತೆ ಬಿದ್ದೋಯ್ತು.", "ಥೂ, ಎಷ್ಟು ಕಸ."] : ["Ugh, this mess again.", "Ugh, there's more under here."];
  const sounds = await Promise.all([...mutters, kannada ? "ಹೂಂ, ಹೇಳು." : "Yes please."].map(voiceOf));
  const line = new WebSocket(`ws://localhost:${PORT}/call`, { origin: `http://localhost:${PORT}` });
  const got: ToBrowser[] = [];
  line.on("message", (data, isBinary) => void (isBinary || got.push(JSON.parse(data.toString()) as ToBrowser)));
  const said = () => got.flatMap((m) => (m.type === "say" ? [m.text] : []));
  const until = async (ready: () => boolean, seconds: number) => {
    for (let n = 0; n < seconds * 20 && !ready(); n++) await sleep(50);
    return ready();
  };
  const talk = async (sound: Buffer) => {
    const all = Buffer.concat([sound, Buffer.alloc(13 * 3200)]);
    for (let at = 0; at < all.length; at += 3200) {
      line.send(all.subarray(at, at + 3200));
      await sleep(100);
    }
  };
  await new Promise((resolve, reject) => line.once("open", resolve).once("error", reject));
  line.send(JSON.stringify({ type: "start", task: kannada ? "ಡೆಸ್ಕ್ ಕ್ಲೀನ್ ಮಾಡೋದು" : "clean my desk", language: kannada ? "kn" : "en" }));
  await until(() => said().length === 1, 12);
  line.send(JSON.stringify({ type: "played" }));
  await sleep(46_000); // until then, words count as an answer to the opening
  await talk(sounds[0]!);
  await talk(sounds[1]!);
  const offered = await until(() => said().at(-1) === language.oneStep, 15);
  line.send(JSON.stringify({ type: "played" }));
  await sleep(300);
  await talk(sounds[2]!);
  const helped = await until(() => said().length === 3, 12);
  line.close();
  console.log(`     third call heard: ${got.flatMap((m) => (m.type === "heard" ? [`${m.text} (${m.action})`] : [])).join(" / ")}`);
  console.log(`${offered ? "ok  " : "MISS"} he noticed: ${said()[1] ?? "nothing"}`);
  console.log(`${helped ? "ok  " : "MISS"} after a yes: ${said()[2] ?? "nothing"}`);
  return offered && helped;
}

let failures = 0;
try {
  const watched = watchedCall();
  watched.catch(() => undefined);
  const dialled = performance.now();
  await new Promise((resolve, reject) => socket.once("open", resolve).once("error", reject));
  socket.send(JSON.stringify({ type: "start", task: "clean my desk", language: kannada ? "kn" : "en" }));
  const hello = await waitFor("audio", 0);
  const first = seen.find(({ message }) => message.type === "say")?.message;
  console.log(`Opening after ${hello ? Math.round(hello.at - dialled) : "never"} ms: ${first?.type === "say" ? first.text : "nothing"}`);
  if (!hello) failures++;
  socket.send(JSON.stringify({ type: "played" }));

  for (const [i, [line, want]] of script.entries()) {
    const from = seen.length;
    const voice = voices[i]!;
    for (let at = 0; at < voice.length; at += 3200) {
      socket.send(voice.subarray(at, at + 3200));
      await sleep(100);
    }
    const stopped = performance.now();
    for (let n = 0; n < 13; n++) {
      socket.send(Buffer.alloc(3200));
      await sleep(100);
    }
    const heard = (await waitFor("heard", from))?.message;
    const got = heard?.type === "heard" ? heard.action : "nothing";
    const reply = got === "quiet" ? undefined : await waitFor("audio", from);
    const say = seen.slice(from).find(({ message }) => message.type === "say")?.message;
    // Asked how long it has been, he once asked what time to call, and this still passed.
    const toldTime = !HOW_LONG.test(line) || (say?.type === "say" && MINUTE.test(say.text) && !PHONING.test(say.text));
    const good = got === want && toldTime;
    if (!good) failures++;
    console.log(`${good ? "ok  " : "MISS"} said "${line}" | heard "${heard?.type === "heard" ? heard.text : ""}" | ${got}${reply ? ` | "${say?.type === "say" ? say.text : ""}" ${Math.round(reply.at - stopped)} ms after speech` : ""}`);
    if (reply) {
      await sleep(300);
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "played" }));
    }
  }
  const ended = await waitFor("ended", 0, 5000);
  console.log(ended ? "ok   call ended after confirming" : "MISS call did not end");
  if (!ended) failures++;
  if (ended?.message.type === "ended") spent.push(ended.message.cost ?? 0);
  const report = seen.find(({ message }) => message.type === "report")?.message;
  const learned = report?.type === "report" && report.feedback === "less";
  console.log(`${learned ? "ok  " : "MISS"} learned: ${JSON.stringify(report)}`);
  if (!learned) failures++;
  const told = seen.some(({ message }) => message.type === "say" && message.text === language.promise(8, 12, "less"));
  console.log(`${told ? "ok  " : "MISS"} said the new check-in time out loud`);
  if (!told) failures++;
  for (const good of await Promise.all([secondCall(), preparedCall(), watched])) if (!good) failures++;
  for (const { message } of seen) if (message.type === "error") console.log("error shown:", message.message);
} finally {
  socket.close();
  server.kill();
}
console.log(`Cost: ${spent.map((rupees) => `₹${rupees.toFixed(2)}`).join(" + ")}`);
console.log(failures ? `${failures} problem(s)` : "ALL GOOD");
process.exit(failures ? 1 : 0);
