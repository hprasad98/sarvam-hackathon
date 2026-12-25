// Can Sarvam Document AI read street signs?
// Usage: node --env-file=.env sign-test.mjs signs
// Name photos by language: kn-1.jpg, hi-2.jpg, ta-3.png. Needs Node 20.6+.
import { readFile, readdir, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";

const API = process.env.SARVAM_API_URL ?? "https://api.sarvam.ai";
const KEY = process.env.SARVAM_API_KEY;
const DIR = process.argv[2] ?? "signs";
const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png" };
const DONE = ["completed", "partially_completed", "failed", "rejected"];
const LANGS = "hi bn ta te mr gu kn ml as ur sa ne doi brx pa od kok mai sd ks mni sat en".split(" ");

async function call(path, options = {}) {
  const res = await fetch(`${API}/doc-ai/v1/job/${path}`, {
    ...options,
    headers: { "api-subscription-key": KEY },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  return res.json();
}

async function readSign(name) {
  const lang = name.split(/[-_.]/)[0].toLowerCase();
  if (!LANGS.includes(lang)) throw new Error("start the file name with a language code, like kn-1.jpg");
  const form = new FormData();
  const type = MIME[extname(name).toLowerCase()];
  form.append("file", new Blob([await readFile(join(DIR, name))], { type }), name);
  form.append("language", `${lang}-IN`);
  form.append("output_format", "md");

  const { job_id } = await call("parse", { method: "POST", body: form });
  for (let i = 0; i < 60; i++) {
    const { status } = await call(`${job_id}/status`);
    if (status === "failed" || status === "rejected") throw new Error(`job ${status}`);
    if (DONE.includes(status)) return call(`${job_id}/results`);
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("no result after 2 minutes");
}

if (!KEY) {
  console.error("SARVAM_API_KEY is missing. Add it to .env");
  process.exit(1);
}
const all = (await readdir(DIR)).filter((n) => !n.startsWith(".")).sort();
const photos = all.filter((n) => MIME[extname(n).toLowerCase()]);
for (const n of all) if (!photos.includes(n)) console.log(`Skipped ${n}: use JPG or PNG`);
if (!photos.length) console.log(`No JPG or PNG photos in ${DIR}`);

const raw = {};
for (const name of photos) {
  console.log(`\n=== ${name}`);
  try {
    const out = (raw[name] = await readSign(name));
    const blocks = out.documents.flatMap((d) => d.pages ?? []).flatMap((p) => p.blocks ?? []);
    blocks.sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0));
    console.log(blocks.map((b) => b.text).filter(Boolean).join("\n") || "(no text found)");
  } catch (err) {
    console.log(`FAILED: ${err.message}`);
  }
}
await writeFile("results.json", JSON.stringify(raw, null, 2));
console.log("\nFull output saved to results.json");
