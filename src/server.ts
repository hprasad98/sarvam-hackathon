// Serves the page and connects each browser to one call. The Sarvam key never leaves this process.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import { Call } from "./call.ts";
import { Meter, type Account } from "./cost.ts";
import { confirmsDone, decide } from "./decide.ts";
import { nameTask, toHabits, whatAbout, type Habits } from "./habits.ts";
import { fixedLines, languages, toLanguage, type Language } from "./language.ts";
import { saidDone, toNote, writeNote, type Note } from "./memory.ts";
import { chat, listen, speak } from "./sarvam.ts";

const key = process.env.SARVAM_API_KEY ?? "";
if (!key) {
  console.error("SARVAM_API_KEY is missing. Copy .env.example to .env and add your key.");
  process.exit(1);
}
const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? "127.0.0.1";
const MAX_CALL_MINUTES = Number(process.env.MAX_CALL_MINUTES ?? 45);
const MAX_DAILY_MINUTES = Number(process.env.MAX_DAILY_MINUTES ?? 180);
const MAX_CALLS = Number(process.env.MAX_CALLS ?? 3);

const files: Record<string, [string, string]> = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/habits.js": ["habits.js", "text/javascript; charset=utf-8"],
  "/notes.js": ["notes.js", "text/javascript; charset=utf-8"],
  "/mic.js": ["mic.js", "text/javascript; charset=utf-8"],
};
const server = createServer(async (request, response) => {
  const file = files[new URL(request.url ?? "/", "http://localhost").pathname];
  if (!file) return void response.writeHead(404).end("Not found");
  const body = await readFile(fileURLToPath(new URL(`../public/${file[0]}`, import.meta.url)));
  response.writeHead(200, { "Content-Type": file[1], "Cache-Control": "no-cache" }).end(body);
});

/** Sound for the lines that never change. Each is paid for once. */
const sounds = new Map<string, Promise<Buffer>>();
const reusable = new Map<Language, Set<string>>(Object.values(languages).map((language) => [language, fixedLines(language)]));

function say(text: string, language: Language, account: Account): Promise<Buffer> {
  if (!reusable.get(language)?.has(text)) return speak(text, language, account);
  const id = `${language.voice} ${text}`;
  const sound = sounds.get(id) ?? speak(text, language, account);
  sounds.set(id, sound);
  sound.catch(() => sounds.delete(id));
  return sound;
}

let active = 0;
let day = "";
let usedMs = 0;
const usedToday = (): number => {
  const today = new Date().toDateString();
  if (today !== day) [day, usedMs] = [today, 0];
  return usedMs / 60_000;
};

const sockets = new WebSocketServer({
  server,
  path: "/call",
  maxPayload: 32 * 1024,
  // Only this site's own page may open a call.
  verifyClient: ({ origin, req }: { origin: string; req: { headers: { host?: string } } }) =>
    URL.canParse(origin) && new URL(origin).host === req.headers.host,
});

sockets.on("connection", (socket) => {
  let started = false;
  const giveUp = setTimeout(() => socket.close(), 10_000);
  socket.on("error", (error) => console.error("Browser connection:", error.message));
  socket.on("message", function first(data, isBinary) {
    if (started || isBinary) return;
    const message = parse(data.toString());
    const task = typeof message?.task === "string" ? message.task.trim().slice(0, 200) : "";
    if (message?.type !== "start" || !task) return;
    started = true;
    clearTimeout(giveUp);
    socket.off("message", first);
    if (active >= MAX_CALLS || usedToday() >= MAX_DAILY_MINUTES) {
      socket.send(JSON.stringify({ type: "error", message: "The line is busy right now. Please try later." }));
      return socket.close();
    }
    run(socket, task, toNote(message.note), toHabits(message.habits), toLanguage(message.language));
  });
  socket.on("close", () => clearTimeout(giveUp));
});

function parse(text: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

function run(socket: WebSocket, task: string, note: Note | undefined, habits: Habits, language: Language): void {
  active++;
  const startedAt = Date.now();
  const account = { key, meter: new Meter() };
  let paused = false;
  const call = new Call(
    task,
    {
      decide: (moment) => decide(moment, account),
      confirmsDone: (heard) => confirmsDone(heard, account),
      chat: (system, lines) => chat(system, lines, account),
      speak: (text) => say(text, language, account),
      whatAbout: (heard, about) => whatAbout(heard, about, account),
      nameTask: (heard) => nameTask(heard, (system, lines) => chat(system, lines, account)),
      writeNote: (about, lines) =>
        writeNote(about, lines, (system, asked) => chat(system, asked, account), (said, done) => saidDone(said, done, account), language.noteStyle),
    },
    {
      send: (message) => {
        if (socket.readyState === socket.OPEN) {
          socket.send(JSON.stringify(message.type === "ended" ? { ...message, cost: account.meter.total } : message));
        }
        if (message.type === "ended") socket.close();
      },
      audio: (sound) => {
        if (socket.readyState === socket.OPEN) socket.send(sound);
      },
    },
    { note, habits, language },
  );
  const ears = listen(
    {
      onPartial: (text) => call.partial(text),
      onFinal: (text) => void call.heard(text),
      onClosed: (reason) => {
        console.error("Listening stopped:", reason);
        if (socket.readyState !== socket.OPEN) return;
        socket.send(JSON.stringify({ type: "error", message: "I can't hear you any more. Please start the call again." }));
        void call.end();
      },
    },
    language.code,
    account,
  );
  const limit = setTimeout(() => void call.end(language.timeUp), MAX_CALL_MINUTES * 60_000);

  socket.on("message", (data, isBinary) => {
    if (isBinary) {
      if (!paused) ears.hear(data as Buffer);
      return;
    }
    const message = parse(data.toString());
    if (message?.type === "played") call.played();
    if (message?.type === "pause") call.pause((paused = message.paused === true));
    if (message?.type === "end") void call.end();
  });
  socket.on("close", () => {
    active--;
    usedToday();
    usedMs += Date.now() - startedAt;
    clearTimeout(limit);
    ears.close();
    call.drop();
  });
  call.begin().catch((error: unknown) => {
    console.error("Could not start:", error instanceof Error ? error.message : error);
    socket.send(JSON.stringify({ type: "error", message: "I couldn't start the call. Please try again." }));
    void call.end();
  });
}

server.listen(PORT, HOST, () => console.log(`Stay on the line: http://localhost:${PORT}`));
