// Every call to Sarvam goes through this file.
import WebSocket from "ws";

const API = "https://api.sarvam.ai";

async function post(path: string, body: unknown, key: string): Promise<Response> {
  const response = await fetch(API + path, {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Sarvam ${path} returned ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return response;
}

/** Sarvam Prism: typed questions in, probabilities out. */
export async function ask<T>(state: string, questions: Record<string, unknown>, key: string): Promise<T> {
  const response = await post("/v2/systemone", { model: "sarvam-prism", state, questions }, key);
  return ((await response.json()) as { answers: T }).answers;
}

export interface Line {
  role: "user" | "assistant";
  content: string;
}

/** Sarvam 105B: the companion's next words. */
export async function chat(system: string, lines: Line[], key: string): Promise<string> {
  const response = await post(
    "/v2/chat/completions",
    { model: "sarvam-105b-conversations", messages: [{ role: "system", content: system }, ...lines], max_tokens: 90 },
    key,
  );
  const data = (await response.json()) as { choices: { message: { content: string | null } }[] };
  const text = data.choices[0]?.message.content?.trim();
  if (!text) throw new Error("Sarvam 105B returned no text");
  return text;
}

/** Bulbul: text to audio. */
export async function speak(text: string, key: string, codec: "mp3" | "linear16" = "mp3"): Promise<Buffer> {
  const response = await post(
    "/text-to-speech/stream",
    {
      text,
      language_code: "en-IN",
      model: "bulbul:v4-flash",
      speaker: "simran_en_customer",
      output_audio_codec: codec,
      speech_sample_rate: codec === "linear16" ? 16000 : 24000,
    },
    key,
  );
  return Buffer.from(await response.arrayBuffer());
}

export interface Listener {
  onPartial(text: string): void;
  onFinal(text: string): void;
  onClosed(reason: string): void;
}
export interface Ears {
  hear(pcm: Buffer): void;
  close(): void;
}

/** Saaras: live speech to text. Expects 16 kHz mono 16-bit audio. */
export function listen(listener: Listener, key: string): Ears {
  const query = new URLSearchParams({
    language_code: "en-IN",
    model: "saaras:v4",
    stream_type: "fast",
    silence_duration_ms: "700",
  });
  const socket = new WebSocket(`wss://api.sarvam.ai/speech-to-text-realtime/ws?${query}`, {
    headers: { "api-subscription-key": key },
  });
  const waiting: Buffer[] = [];
  let closing = false;
  let reason = "";

  socket.on("open", () => {
    for (const pcm of waiting.splice(0)) socket.send(pcm);
  });
  // Quiet stretches send no audio, so keep the line open.
  const keepAlive = setInterval(() => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ event: "ping" }));
  }, 20_000);

  socket.on("message", (data) => {
    const message = JSON.parse(data.toString()) as { event: string; text?: string; code?: string; message?: string };
    if (message.event === "transcript.partial" && message.text?.trim()) listener.onPartial(message.text.trim());
    if (message.event === "transcript.final" && message.text?.trim()) listener.onFinal(message.text.trim());
    if (message.event === "error") reason = `${message.code}: ${message.message}`;
    if (message.event === "session.end") socket.close();
  });
  socket.on("error", (error) => (reason ||= error.message));
  socket.on("close", (code) => {
    clearInterval(keepAlive);
    if (!closing) listener.onClosed(reason || `closed with ${code}`);
  });

  return {
    hear(pcm) {
      if (socket.readyState === WebSocket.OPEN) socket.send(pcm);
      else if (socket.readyState === WebSocket.CONNECTING && waiting.length < 100) waiting.push(pcm);
    },
    close() {
      closing = true;
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ event: "end" }));
        setTimeout(() => socket.terminate(), 3000).unref();
      } else socket.terminate();
    },
  };
}
