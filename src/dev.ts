// Only for `npm run dev`: refreshes the open page when a file changes. Node's --watch restarts the server itself.
import { watch } from "node:fs";
import type { ServerResponse } from "node:http";

/** The page reloads when a page file changes, or when it reconnects after a restart. Never during a call or a ring. */
const SCRIPT = `<script type="module">
let started, waiting;
const reload = () => { waiting = ["call", "ringing"].some((id) => document.getElementById(id)?.hidden === false); if (!waiting) location.reload(); };
const events = new EventSource("/dev");
events.onmessage = ({ data }) => { if (data === "changed" || (started && started !== data)) reload(); else started = data; };
setInterval(() => waiting && reload(), 1000);
</script>`;

export function devReload(folder: string): { connect(response: ServerResponse): void; addTo(page: Buffer): string } {
  const pages = new Set<ServerResponse>();
  const started = String(Date.now());
  let timer: NodeJS.Timeout | undefined;
  watch(folder, { recursive: true }, () => {
    // Editors often write a file more than once.
    clearTimeout(timer);
    timer = setTimeout(() => pages.forEach((page) => page.write("data: changed\n\n")), 100);
  });
  return {
    connect(response) {
      response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" }).write(`retry: 500\ndata: ${started}\n\n`);
      pages.add(response);
      response.on("close", () => pages.delete(response));
    },
    addTo: (page) => page.toString().replace("</body>", `${SCRIPT}\n</body>`),
  };
}
