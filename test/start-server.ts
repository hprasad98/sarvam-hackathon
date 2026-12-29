import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SERVER = fileURLToPath(new URL("../src/server.ts", import.meta.url));

/**
 * Starts the app with no real key and nothing left to spend. Returns the way to stop it.
 * Each has its own folder: test files run side by side, and on a first run they would all try to make the same keys.
 */
export async function startServer(PORT: string): Promise<() => Promise<void>> {
  const DATA_DIR = await mkdtemp(join(tmpdir(), "stay-on-the-line-"));
  const server = spawn(process.execPath, [SERVER], {
    env: { ...process.env, PORT, DATA_DIR, SARVAM_API_KEY: "not-a-real-key", RUPEES_PER_DAY: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const stopped = once(server, "exit");
  const stop = async (): Promise<void> => {
    server.kill();
    await stopped;
    await rm(DATA_DIR, { recursive: true, force: true });
  };
  const ready = await Promise.race([once(server.stdout, "data").then(() => true), stopped.then(() => false)]);
  if (ready) return stop;
  await stop();
  throw new Error("The server stopped before it was ready.");
}
