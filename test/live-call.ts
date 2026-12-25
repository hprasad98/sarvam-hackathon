// A full call against the real Sarvam, using a made-up speaker. Spends a few rupees of credits.
import { spawn } from "node:child_process";
import WebSocket from "ws";
import { speak } from "../src/sarvam.ts";
import type { ToBrowser } from "../src/call.ts";

const key = process.env.SARVAM_API_KEY ?? "";
const PORT = "3999";
const script: [string, string][] = [
  ["Where did this even come from?", "quiet"],
  ["I'm stuck. There is just too much paper.", "speak"],
  ["Tara, how long have I been doing this?", "speak"],
  ["That's it, the whole desk is clean.", "finish"],
  ["Yes, we are done.", "finish"],
];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const voices = await Promise.all(script.map(([line]) => speak(line, key, "linear16")));

const server = spawn(process.execPath, ["src/server.ts"], { env: { ...process.env, PORT }, stdio: ["ignore", "pipe", "inherit"] });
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

let failures = 0;
try {
  const dialled = performance.now();
  await new Promise((resolve, reject) => socket.once("open", resolve).once("error", reject));
  socket.send(JSON.stringify({ type: "start", task: "clean my desk" }));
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
    if (got !== want) failures++;
    console.log(`${got === want ? "ok  " : "MISS"} said "${line}" | heard "${heard?.type === "heard" ? heard.text : ""}" | ${got}${reply ? ` | "${say?.type === "say" ? say.text : ""}" ${Math.round(reply.at - stopped)} ms after speech` : ""}`);
    if (reply) {
      await sleep(300);
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "played" }));
    }
  }
  const ended = await waitFor("ended", 0, 5000);
  console.log(ended ? "ok   call ended after confirming" : "MISS call did not end");
  if (!ended) failures++;
  for (const { message } of seen) if (message.type === "error") console.log("error shown:", message.message);
} finally {
  socket.close();
  server.kill();
}
console.log(failures ? `${failures} problem(s)` : "ALL GOOD");
process.exit(failures ? 1 : 0);
