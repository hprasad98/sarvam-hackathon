// Serves the page and connects each browser to one call. The Sarvam key never leaves this process.
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import { Bookings, openFile } from "./booked.ts";
import { Call } from "./call.ts";
import { Meter, type Account } from "./cost.ts";
import { devReload } from "./dev.ts";
import { confirmsDone, decide, stopsEarly } from "./decide.ts";
import { nameTask, toHabits, whatAbout, type Habits } from "./habits.ts";
import { fixedLines, languages, toLanguage, type Language } from "./language.ts";
import { toBooked, whenToCall, type Booked } from "./later.ts";
import { caller, Limits, readRules, type Refusal } from "./limits.ts";
import { saidDone, toNote, toWins, writeNote, type Note } from "./memory.ts";
import { RULES, toTasks } from "./plan.ts";
import { helpersFor, prepare, toPrepared, type Prepared } from "./prepare.ts";
import { loadKeys, readJson, RingTest, sender, toAddress } from "./ring.ts";
import { chat, dictate, listen, speak } from "./sarvam.ts";
import { sawTrouble, tookOffer, watch } from "./watch.ts";

const key = process.env.SARVAM_API_KEY ?? "";
if (!key) {
  console.error("SARVAM_API_KEY is missing. Copy .env.example to .env and add your key.");
  process.exit(1);
}
const PORT = Number(process.env.PORT ?? 3000);
const onRailway = Boolean(process.env.RAILWAY_ENVIRONMENT_NAME);
const HOST = process.env.HOST ?? (onRailway ? "0.0.0.0" : "127.0.0.1");
const limits = new Limits(readRules(process.env));
const PUBLIC = fileURLToPath(new URL("../public/", import.meta.url));
const dev = process.argv.includes("--dev") ? devReload(PUBLIC) : undefined;
const DATA_DIR = process.env.DATA_DIR ?? fileURLToPath(new URL("../.data", import.meta.url));
const ringKeys = await loadKeys(DATA_DIR);
const sendRing = sender(ringKeys, `https://${process.env.RAILWAY_PUBLIC_DOMAIN ?? "localhost"}`);
const ringTest = new RingTest(sendRing);
const bookingFile = await openFile(DATA_DIR);
const bookings = new Bookings(sendRing, bookingFile.save, bookingFile.saved);
setInterval(() => bookings.tick(), 1000);
/** On the owner's own computer a call can be longer, and nothing is counted. */
const OWNER_CALL_MINUTES = 45;
const AUDIO_BYTES_PER_MS = 32;

const { callMinutes, callsPerPerson } = limits.rules;
const REFUSED: Record<Refusal, string> = {
  busy: "All the lines are busy right now. Please try again in a few minutes.",
  person: "You've had your calls for today. Please come back tomorrow.",
  day: "Today's free calls are used up. Please come back tomorrow.",
};

const files: Record<string, [string, string]> = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/habits.js": ["habits.js", "text/javascript; charset=utf-8"],
  "/notes.js": ["notes.js", "text/javascript; charset=utf-8"],
  "/bridge.js": ["bridge.js", "text/javascript; charset=utf-8"],
  "/booking.js": ["booking.js", "text/javascript; charset=utf-8"],
  "/plan.js": ["plan.js", "text/javascript; charset=utf-8"],
  "/push.js": ["push.js", "text/javascript; charset=utf-8"],
  "/bear.png": ["bear.png", "image/png"],
  "/icon.svg": ["icon.svg", "image/svg+xml"],
  "/ring": ["ring.html", "text/html; charset=utf-8"],
  "/ring.js": ["ring.js", "text/javascript; charset=utf-8"],
  "/sw.js": ["sw.js", "text/javascript; charset=utf-8"],
  "/manifest.webmanifest": ["manifest.webmanifest", "application/manifest+json"],
  "/mic.js": ["mic.js", "text/javascript; charset=utf-8"],
};
for (const name of ["words", ...Object.keys(languages).filter((code) => code !== "en").map((code) => `words/${code}`)]) files[`/${name}.js`] = [`${name}.js`, "text/javascript; charset=utf-8"];
/** Only this site's own page may open a call or ask for a ring. */
const fromThisSite = (origin: string | undefined, host: string | undefined): boolean => origin !== undefined && URL.canParse(origin) && new URL(origin).host === host;

/** Prepares the task while the person waits for the ring. Without it, the ring brings a ready-made step. `left` is used once, never kept. */
async function getReady(id: string, person: string | undefined, left: string): Promise<void> {
  const booking = bookings.see(id);
  const meter = new Meter();
  if (!booking || (person !== undefined && !limits.prepare(person, meter))) return;
  const prepared = await prepare(left ? `${booking.task}. ${left}` : booking.task, toLanguage(booking.language).prepare, helpersFor({ key, meter }));
  if (prepared) bookings.ready(id, prepared);
}

function book(path: string, asked: Record<string, unknown>, person: string | undefined): [number, object] {
  if (path === "/bookings/add") {
    const id = bookings.add(person ?? "owner", asked);
    if (id !== "wrong" && id !== "full") getReady(id, person, toNote({ next: asked.left })?.next ?? "").catch((error: unknown) => console.error("Could not prepare:", error instanceof Error ? error.message.slice(0, 80) : "unknown"));
    return id === "wrong" ? [400, {}] : id === "full" ? [429, {}] : [200, { id }];
  }
  if (path === "/bookings/remove") {
    bookings.remove(asked.id);
    return [200, {}];
  }
  const shown = path === "/bookings/later" ? bookings.later(asked.id) : path === "/bookings/see" ? bookings.see(asked.id) : undefined;
  return shown ? [200, shown] : [404, {}];
}

const SOUNDS = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav"];
/** Half a minute of speech is far smaller than this. */
const MOST_SOUND = 1024 * 1024;

/** The whole recording, or undefined as soon as it is too big. Reading stops there. */
function readSound(request: IncomingMessage): Promise<Buffer | undefined> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = [];
    let size = 0;
    const read = (part: Buffer): void => {
      size += part.length;
      if (size <= MOST_SOUND) return void parts.push(part);
      request.off("data", read).pause();
      resolve(undefined);
    };
    request.on("data", read).once("end", () => resolve(Buffer.concat(parts))).once("error", reject);
  });
}

/** A voice note in, a list of tasks out. The recording and the list are never saved or logged. */
async function plan(request: IncomingMessage, response: ServerResponse, code: string | null): Promise<void> {
  const answer = (status: number, body: object = {}): void =>
    void response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", ...(status === 413 && { Connection: "close" }) }).end(JSON.stringify(body));
  const type = (request.headers["content-type"] ?? "").split(";")[0]!.trim().toLowerCase();
  if (!SOUNDS.includes(type)) return answer(415);
  const sound = await readSound(request);
  if (!sound) return answer(413);
  if (!sound.length) return answer(400);
  const language = toLanguage(code);
  const meter = new Meter();
  const person = caller(request, onRailway);
  if (person !== undefined && !limits.plan(person, meter)) return answer(429);
  const text = await dictate(sound, type, language.hears ?? language.code, RULES, { key, meter });
  answer(200, { tasks: toTasks(text) });
}

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  if (pathname === "/limits") {
    const shown = caller(request, onRailway) === undefined ? {} : { callMinutes, callsPerPerson };
    return void response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end(JSON.stringify(shown));
  }
  if (pathname === "/ring/key") {
    return void response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end(JSON.stringify({ publicKey: ringKeys.publicKey }));
  }
  if (pathname === "/plan") {
    if (request.method !== "POST" || !fromThisSite(request.headers.origin, request.headers.host)) return void response.writeHead(403).end();
    return void plan(request, response, new URL(request.url ?? "/", "http://localhost").searchParams.get("language")).catch((error: unknown) => {
      console.error("Could not plan:", error instanceof Error ? error.message.slice(0, 80) : "unknown");
      if (!response.headersSent) response.writeHead(502).end();
    });
  }
  if (pathname === "/ring/test" || pathname.startsWith("/bookings/")) {
    if (request.method !== "POST" || !fromThisSite(request.headers.origin, request.headers.host)) return void response.writeHead(403).end();
    const asked = await readJson(request).catch(() => undefined);
    if (pathname !== "/ring/test") {
      const [status, answer] = book(pathname, asked && typeof asked === "object" ? { ...asked } : {}, caller(request, onRailway));
      return void response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end(JSON.stringify(answer));
    }
    const address = toAddress(asked);
    if (!address) return void response.writeHead(400).end();
    return void response.writeHead(ringTest.start(caller(request, onRailway) ?? "owner", address) ? 204 : 429).end();
  }
  if (dev && pathname === "/dev") return dev.connect(response);
  const file = files[pathname];
  if (!file) return void response.writeHead(404).end("Not found");
  const body = await readFile(PUBLIC + file[0]).catch(() => undefined);
  if (!body) return void response.writeHead(404).end("Not found");
  response.writeHead(200, { "Content-Type": file[1], "Cache-Control": "no-cache" }).end(dev && file[0].endsWith(".html") ? dev.addTo(body) : body);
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
  verifyClient: ({ origin, req }: { origin: string; req: { headers: { host?: string } } }) => fromThisSite(origin, req.headers.host),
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
    run(socket, meter, person !== undefined, task, toNote(message.note), toHabits(message.habits), toLanguage(message.language), toPrepared(message.prepared), toWins(message.wins));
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

/** How long to wait for the page to book a call. */
const BOOKING_MS = 6_000;

function run(socket: WebSocket, meter: Meter, limited: boolean, task: string, note: Note | undefined, habits: Habits, language: Language, prepared: Prepared | undefined, wins: string[]): void {
  const startedAt = Date.now();
  const account = { key, meter };
  let paused = false;
  let onBooked: ((booked: Booked | undefined) => void) | undefined;
  const call = new Call(
    task,
    {
      decide: (moment) => decide(moment, account),
      confirmsDone: (heard) => confirmsDone(heard, account),
      stopsEarly: (about, said) => stopsEarly(about, said, account),
      chat: (system, lines) => chat(system, lines, account),
      speak: (text) => say(text, language, account),
      whatAbout: (heard, about) => whatAbout(heard, about, account),
      nameTask: (heard) => nameTask(heard, (system, lines) => chat(system, lines, account)),
      watch: async (about, muttered) => sawTrouble(await watch(about, muttered, account)),
      tookOffer: (offer, heard) => tookOffer(offer, heard, account),
      when: (heard) => whenToCall(heard, (system, lines) => chat(system, lines, account)),
      book: (when) =>
        new Promise((resolve) => {
          onBooked = resolve;
          setTimeout(() => resolve(undefined), BOOKING_MS);
          socket.send(JSON.stringify({ type: "book", when }));
        }),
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
    { note, habits, language, prepared, wins },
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
    language.hears ?? language.code,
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
    if (message?.type === "booked") onBooked?.(toBooked(message));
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
