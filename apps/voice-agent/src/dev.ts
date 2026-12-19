/**
 * Runs the service from its source, and again after a change or a crash.
 * `tsx watch` waits for a change after a crash, and kills a service that is
 * still closing, which leaves its models running for ten seconds.
 */
import type { ChildProcess } from "node:child_process";
import { spawn } from "node:child_process";
import { watch } from "node:fs";

const SERVICE = [
  "--import=tsx",
  "--env-file-if-exists=.env.local",
  "src/main.ts",
  "dev",
];
const WATCHED = ["src", "../../packages/voice-protocol/dist"];
/** One save can change several files. */
const SETTLE_MS = 200;
/** A service that ends sooner than this can't start, and would not next time. */
const STARTED_MS = 5_000;
const CLOSE_MS = 8_000;

let service: ChildProcess | null = null;
let isEnding = false;
let hasChanged = false;

function start() {
  const startedAt = Date.now();
  hasChanged = false;
  service = spawn(process.execPath, SERVICE, { stdio: "inherit" });
  service.once("exit", (code) => {
    service = null;
    if (isEnding) process.exit(code ?? 0);
    if (hasChanged || Date.now() - startedAt > STARTED_MS) {
      start();
      return;
    }
    console.info("The voice agent could not start. Waiting for a change.");
  });
}

function close() {
  const closing = service;
  closing?.kill("SIGTERM");
  setTimeout(() => closing?.kill("SIGKILL"), CLOSE_MS).unref();
}

let settling: NodeJS.Timeout | undefined;
for (const folder of WATCHED) {
  watch(folder, { recursive: true }, (_, file) => {
    if (file?.endsWith(".test.ts")) return;
    clearTimeout(settling);
    settling = setTimeout(() => {
      hasChanged = true;
      if (service) close();
      else start();
    }, SETTLE_MS);
  });
}

// Ctrl-C reaches the service by itself, and twice means "at once" to it.
process.on("SIGINT", () => {
  isEnding = true;
  if (!service) process.exit();
});
process.once("SIGTERM", () => {
  isEnding = true;
  if (!service) process.exit();
  close();
});

start();
