// Redraws docs/diagrams/*.png from docs/architecture.drawio. Run: node docs/render-diagrams.mjs
// Needs Chrome (set CHROME to its path if it is elsewhere) and internet for the draw.io viewer.
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const chrome = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const xml = await readFile(here("architecture.drawio"), "utf8");
const pages = [...xml.matchAll(/<diagram [^>]*name="([^"]*)"[\s\S]*?pageWidth="(\d+)" pageHeight="(\d+)"/g)];
const folder = await mkdtemp(join(tmpdir(), "diagrams-"));

try {
  await Promise.all(
    pages.map(async ([, name, width, height], page) => {
      const config = JSON.stringify({ xml, page, nav: false, resize: true, toolbar: "", lightbox: false });
      const html = join(folder, `${page}.html`);
      const image = here(`diagrams/${name.toLowerCase().replaceAll(" ", "-")}.png`);
      await writeFile(
        html,
        `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff"><div class="mxgraph" data-mxgraph="${config
          .replaceAll("&", "&amp;")
          .replaceAll('"', "&quot;")}"></div><script src="https://viewer.diagrams.net/js/viewer-static.min.js"></script>`,
      );
      await promisify(execFile)(chrome, [
        "--headless=new",
        "--disable-gpu",
        `--user-data-dir=${join(folder, `profile${page}`)}`,
        `--window-size=${width},${Number(height) + 20}`,
        "--virtual-time-budget=10000",
        `--screenshot=${image}`,
        pathToFileURL(html).href,
      ]);
      console.log("Drew", image);
    }),
  );
} finally {
  await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
