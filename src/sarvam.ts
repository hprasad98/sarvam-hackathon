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
  // Only the status, because this gets logged and the answer could repeat what somebody said.
  if (!response.ok) throw new Error(`Sarvam ${path} returned ${response.status}`);
  return response;
}

const PAGE_WAIT_MS = 25_000;

/** Document AI: the words on one photographed page, printed or handwritten, in any of its languages. Sarvam keeps the photo for a while. */
export async function readPage(photo: Buffer, { key, meter }: Account): Promise<string> {
  const headers = { "api-subscription-key": key };
  const send = async (path: string, init: RequestInit = {}): Promise<unknown> => {
    const response = await fetch(`${API}/doc-ai/v1/job/${path}`, { ...init, headers, signal: AbortSignal.timeout(15_000) });
    // Never the answer itself, because it could hold words from the page.
    if (!response.ok) throw new Error(`Sarvam Document AI returned ${response.status}`);
    return response.json();
  };
  const form = new FormData();
  form.set("file", new Blob([new Uint8Array(photo)], { type: "image/jpeg" }), "page.jpg");
  form.set("content_type", "mixed");
  form.set("output_format", "md");
  const { job_id: job } = (await send("parse", { method: "POST", body: form })) as { job_id: string };
  meter?.readPage();
  const until = Date.now() + PAGE_WAIT_MS;
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, 700));
    const { status } = (await send(`${job}/status`)) as { status: string };
    if (status === "completed" || status === "partially_completed") break;
    if (status === "failed" || status === "rejected") throw new Error(`Sarvam Document AI: ${status}`);
    if (Date.now() > until) throw new Error("Sarvam Document AI took too long");
  }
  const { documents } = (await send(`${job}/results`)) as { documents?: { pages?: { blocks?: { text?: string }[] }[] }[] };
  return (documents ?? []).flatMap((one) => one.pages ?? []).flatMap((page) => page.blocks ?? []).map((block) => block.text ?? "").join("\n");
}

/** Sarvam Translate: up to 2,000 characters, in a formal style. "Male" gives Hindi the usual polite form for somebody you don't know. Without it, it picked the form for a woman. */
export async function translate(text: string, from: string, to: string, { key, meter }: Account): Promise<string> {
  const body = { input: text, source_language_code: from, target_language_code: to, model: "sarvam-translate:v1", speaker_gender: "Male" };
  const { translated_text: translated } = (await (await post("/translate", body, key)).json()) as { translated_text?: string };
  if (!translated?.trim()) throw new Error("Sarvam Translate returned no text");
  meter?.translated(text);
  return translated.trim();
}

/** Sarvam Prism: typed questions in, probabilities out. */
export async function ask<T>(state: string, questions: Record<string, unknown>, { key, meter }: Account): Promise<T> {
  const response = await post("/v2/systemone", { model: "sarvam-prism", state, questions }, key);
  const { answers, usage } = (await response.json()) as { answers: T; usage?: { input_tokens: number } };
  meter?.decided(usage?.input_tokens ?? 0);
  return answers;
}

export interface Note {
  hear(pcm: Buffer): void;
  /** They stopped talking. Gives what `rules` asked for, or an empty text when nothing was said. */
  finish(): Promise<string>;
  drop(): void;
}

/** Dictate, live: words come back while the person speaks, and what `rules` asked for at the end. */
export function dictate(onWords: (text: string) => void, code: string, rules: string, { key, meter }: Account): Note {
  const query = new URLSearchParams({ language_code: code, encoding: "linear16", sample_rate: "16000" });
  const socket = new WebSocket(`wss://api.sarvam.ai/v2/dictate/ws?${query}`, { headers: { "api-subscription-key": key } });
  const waiting: string[] = [];
  const turns: string[] = [];
  let heard = false;
  let output = "";
  let problem = "";
  const send = (message: object): void => {
    const text = JSON.stringify(message);
    if (socket.readyState === WebSocket.OPEN) socket.send(text);
    else if (socket.readyState === WebSocket.CONNECTING) waiting.push(text);
  };
  const closed = new Promise<void>((resolve) => socket.on("close", () => resolve()));
  socket.on("open", () => {
    for (const text of waiting.splice(0)) socket.send(text);
  });
  socket.on("message", (data) => {
    const message = JSON.parse(data.toString()) as { event: string; text?: string | null; utterance_idx?: number; code?: string };
    const text = message.text?.trim() ?? "";
    if (message.event === "transcript.partial" && text) onWords([...turns, text].filter(Boolean).join(" "));
    if (message.event === "dictation.final") {
      turns[message.utterance_idx ?? turns.length] = text;
      onWords(turns.filter(Boolean).join(" "));
    }
    if (message.event === "output.final") output = text;
    if (message.event === "error") problem = message.code ?? "error"; // never the message, which could repeat what was said
    if (message.event === "session.end") socket.close();
  });
  socket.on("error", () => (problem ||= "no connection"));
  send({ event: "config.update", output_rules: rules });

  return {
    hear(pcm) {
      heard = true;
      send({ event: "audio_input", audio: pcm.toString("base64") });
      meter?.dictated(pcm.length / 32_000);
    },
    async finish() {
      if (!heard) {
        socket.terminate();
        return "";
      }
      send({ event: "end" });
      const limit = setTimeout(() => socket.terminate(), 20_000);
      await closed;
      clearTimeout(limit);
      // Silence is an empty answer. Words with no finished answer is a failure.
      if (!output && (problem || turns.some(Boolean))) throw new Error(`Sarvam Dictate did not finish: ${problem || "no answer"}`);
      return output;
    },
    drop: () => socket.terminate(),
  };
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
