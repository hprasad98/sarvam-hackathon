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
import { caller, Limits, readRules, type Refusal } from "./limits.ts";
import { saidDone, toNote, writeNote, type Note } from "./memory.ts";
import { chat, listen, speak } from "./sarvam.ts";

const key = process.env.SARVAM_API_KEY ?? "";
if (!key) {
  console.error("SARVAM_API_KEY is missing. Copy .env.example to .env and add your key.");
  process.exit(1);
}
const PORT = Number(process.env.PORT ?? 3000);
const onRailway = Boolean(process.env.RAILWAY_ENVIRONMENT_NAME);
const HOST = process.env.HOST ?? (onRailway ? "0.0.0.0" : "127.0.0.1");
const limits = new Limits(readRules(process.env));
/** On the owner's own computer a call can be longer, and nothing is counted. */
const OWNER_CALL_MINUTES = 45;
const AUDIO_BYTES_PER_MS = 32;

const { callMinutes, callsPerPerson } = limits.rules;
const REFUSED: Record<Refusal, string> = {
  busy: "All the lines are busy right now. Please try again in a few minutes.",
  person: `You've had your ${callsPerPerson === 1 ? "call" : `${callsPerPerson} calls`} for today. Please come back tomorrow.`,
  day: "Today's free calls are used up. Please come back tomorrow.",
};

const files: Record<string, [string, string]> = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/habits.js": ["habits.js", "text/javascript; charset=utf-8"],
  "/notes.js": ["notes.js", "text/javascript; charset=utf-8"],
  "/mic.js": ["mic.js", "text/javascript; charset=utf-8"],
};
const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  if (pathname === "/limits") {
    const shown = caller(request, onRailway) === undefined ? {} : { callMinutes, callsPerPerson };
    return void response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end(JSON.stringify(shown));
  }
  const file = files[pathname];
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

const sockets = new WebSocketServer({
  server,
  path: "/call",
  maxPayload: 32 * 1024,
  // Only this site's own page may open a call.
  verifyClient: ({ origin, req }: { origin: string; req: { headers: { host?: string } } }) =>
    URL.canParse(origin) && new URL(origin).host === req.headers.host,
});

sockets.on("connection", (socket, request) => {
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
    const meter = new Meter();
    const person = caller(request, onRailway);
    const refusal = person === undefined ? undefined : limits.start(person, meter);
    if (refusal) {
      socket.send(JSON.stringify({ type: "refused", message: REFUSED[refusal] }));
      return socket.close();
    }
    run(socket, meter, person !== undefined, task, toNote(message.note), toHabits(message.habits), toLanguage(message.language));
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

function run(socket: WebSocket, meter: Meter, limited: boolean, task: string, note: Note | undefined, habits: Habits, language: Language): void {
  const startedAt = Date.now();
  const account = { key, meter };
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
  const limit = setTimeout(() => void call.end(language.timeUp), (limited ? callMinutes : OWNER_CALL_MINUTES) * 60_000);
  let received = 0;

  socket.on("message", (data, isBinary) => {
    if (isBinary) {
      const sound = data as Buffer;
      // Nobody can talk faster than time passes, so anything beyond that is not a real microphone.
      if (paused || received + sound.length > (Date.now() - startedAt + 10_000) * AUDIO_BYTES_PER_MS) return;
      received += sound.length;
      if (limited && limits.spentUp) return void call.end(language.timeUp);
      ears.hear(sound);
      return;
    }
    const message = parse(data.toString());
    if (message?.type === "played") call.played();
    if (message?.type === "pause") call.pause((paused = message.paused === true));
    if (message?.type === "end") void call.end();
  });
  socket.on("close", () => {
    limits.stop(meter);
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
