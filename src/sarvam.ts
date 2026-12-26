// Every call to Sarvam goes through this file.
import WebSocket from "ws";
import type { Account } from "./cost.ts";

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
export async function ask<T>(state: string, questions: Record<string, unknown>, { key, meter }: Account): Promise<T> {
  const response = await post("/v2/systemone", { model: "sarvam-prism", state, questions }, key);
  const { answers, usage } = (await response.json()) as { answers: T; usage?: { input_tokens: number } };
  meter?.decided(usage?.input_tokens ?? 0);
  return answers;
}

/** Dictate: a recording of up to 30 seconds in, and what `rules` asked for out. */
export async function dictate(sound: Buffer, type: string, code: string, rules: string, { key, meter }: Account): Promise<string> {
  const form = new FormData();
  form.set("file", new Blob([new Uint8Array(sound)], { type }), `note.${type.split("/")[1]}`);
  form.set("language_code", code);
  form.set("output_rules", rules);
  const response = await fetch(`${API}/v2/dictate`, { method: "POST", headers: { "api-subscription-key": key }, body: form, signal: AbortSignal.timeout(30_000) });
  // Only the status, because the body could repeat what was said.
  if (!response.ok) throw new Error(`Sarvam /v2/dictate returned ${response.status}`);
  const data = (await response.json()) as {
    transcript?: string;
    output?: { text?: string | null; degraded?: string | null };
    usage?: { audio_duration_s?: number };
  };
  meter?.dictated(data.usage?.audio_duration_s ?? 0);
  const text = data.output?.text ?? "";
  // Silence is an empty answer. Words with no finished answer is a failure.
  if (data.output?.degraded || (!text && data.transcript?.trim())) throw new Error("Sarvam /v2/dictate did not finish");
  return text;
}

export interface Line {
  role: "user" | "assistant";
  content: string;
}

/** Sarvam 105B: the companion's next words, or a longer text when `most` allows it. */
export async function chat(system: string, lines: Line[], { key, meter }: Account, most = 200): Promise<string> {
  const response = await post(
    "/v2/chat/completions",
    { model: "sarvam-105b-conversations", messages: [{ role: "system", content: system }, ...lines], max_tokens: most },
    key,
  );
  const data = (await response.json()) as {
    choices: { message: { content: string | null } }[];
    usage?: { prompt_tokens: number; completion_tokens: number; prompt_tokens_details?: { cached_tokens?: number } };
  };
  if (data.usage) meter?.wrote(data.usage.prompt_tokens, data.usage.prompt_tokens_details?.cached_tokens ?? 0, data.usage.completion_tokens);
  const text = data.choices[0]?.message.content?.trim();
  if (!text) throw new Error("Sarvam 105B returned no text");
  return text;
}

export interface Voice {
  code: string;
  voice: string;
  /** Both are left at the usual value when missing. */
  pace?: number;
  pitch?: number;
}

/** Bulbul: text to audio. */
export async function speak(text: string, { code, voice, pace, pitch }: Voice, { key, meter }: Account, codec: "mp3" | "linear16" = "mp3"): Promise<Buffer> {
  const response = await post(
    "/text-to-speech/stream",
    {
      text,
      language_code: code,
      model: "bulbul:v4-flash",
      speaker: voice,
      pace,
      pitch,
      output_audio_codec: codec,
      speech_sample_rate: codec === "linear16" ? 16000 : 24000,
    },
    key,
  );
  meter?.spoke(text);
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
export function listen(listener: Listener, code: string, { key, meter }: Account): Ears {
  const query = new URLSearchParams({
    language_code: code,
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

  const send = (pcm: Buffer): void => {
    socket.send(pcm);
    meter?.heard(pcm.length);
  };
  socket.on("open", () => {
    for (const pcm of waiting.splice(0)) send(pcm);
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
      if (socket.readyState === WebSocket.OPEN) send(pcm);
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
