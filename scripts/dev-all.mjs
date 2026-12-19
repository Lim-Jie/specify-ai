// Runs the whole product on this machine: the dashboard on 3100, the voice
// agent on 3102 and the example staging site on 3101, with Postgres, LiveKit,
// Mailpit and Inngest in Docker. Ctrl+C stops the three programs and leaves the
// Docker services up; `pnpm dev:all:stop` stops those.
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEMO_FILE = join(ROOT, ".specify-demo.json");

const DASHBOARD_URL = "http://localhost:3100";
// Fixed by docker-compose.dev.yml, and reachable from this machine only.
const DATABASE_URL = "postgresql://specify:specify@localhost:55460/specify";
const LIVEKIT = {
  LIVEKIT_URL: "ws://localhost:7880",
  LIVEKIT_API_KEY: "devkey",
  LIVEKIT_API_SECRET: "secret",
};

const PROGRAMS = [
  {
    name: "web",
    label: "dashboard",
    port: 3100,
    colour: 36,
    args: ["--filter", "web", "dev", "--port", "3100"],
  },
  {
    name: "voice",
    label: "voice agent",
    port: 3102,
    colour: 32,
    args: ["--filter", "voice-agent", "dev"],
  },
  {
    name: "staging",
    label: "staging site",
    port: 3101,
    colour: 33,
    args: ["--filter", "@workspace/example-staging-site", "dev"],
  },
];

const children = [];
let stopping = false;

function say(message) {
  console.log(`\n> ${message}`);
}

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

function run(command, args, problem) {
  const { status, error } = spawnSync(command, args, {
    cwd: ROOT,
    stdio: "inherit",
  });
  if (error?.code === "ENOENT") fail(`${command} is not installed.`);
  if (status !== 0) fail(problem);
}

function readEnvFile(file) {
  const path = join(ROOT, file);
  return existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : null;
}

function createEnvFile(file, values) {
  const path = join(ROOT, file);
  if (existsSync(path)) return;
  const lines = Object.entries(values).map(([key, value]) =>
    /\s/.test(value) ? `${key}="${value}"` : `${key}=${value}`,
  );
  writeFileSync(path, `${lines.join("\n")}\n`, { mode: 0o600 });
  console.log(`Created ${file}.`);
}

function createEnvFiles() {
  const web = readEnvFile("apps/web/.env.local");
  const voice = readEnvFile("apps/voice-agent/.env.local");
  // The two services prove themselves to each other with this one value.
  const serviceSecret =
    web?.VOICE_SERVICE_SECRET ||
    voice?.VOICE_SERVICE_SECRET ||
    randomBytes(32).toString("hex");

  createEnvFile("packages/database/.env", { DATABASE_URL });
  createEnvFile("apps/web/.env.local", {
    DOMAIN_NAME: "localhost:3100",
    BASE_URL: DASHBOARD_URL,
    BETTER_AUTH_URL: DASHBOARD_URL,
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    NEXT_PUBLIC_FF_API_ORIGIN: DASHBOARD_URL,
    NEXT_PUBLIC_IS_CLOUD: "false",
    DATABASE_URL,
    STORAGE_PROVIDER: "local",
    STORAGE_LOCAL_PATH: "./storage",
    MAILER_PROVIDER: "smtp",
    EMAIL_FROM: "Specify <noreply@localhost.test>",
    SMTP_HOST: "localhost",
    SMTP_PORT: "1026",
    SMTP_SECURE: "false",
    SMTP_REQUIRE_TLS: "false",
    INNGEST_DEV: "http://localhost:8288",
    VOICE_SERVICE_SECRET: serviceSecret,
    VOICE_TOKEN_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
    ...LIVEKIT,
    LIVEKIT_PUBLIC_URL: LIVEKIT.LIVEKIT_URL,
  });
  createEnvFile("apps/voice-agent/.env.local", {
    ...LIVEKIT,
    WEB_INTERNAL_URL: DASHBOARD_URL,
    VOICE_SERVICE_SECRET: serviceSecret,
    VOICE_DATA_DIR: "./.data",
    VOICE_AGENT_PORT: "3102",
  });

  if (web && voice && web.VOICE_SERVICE_SECRET !== voice.VOICE_SERVICE_SECRET) {
    fail(
      "VOICE_SERVICE_SECRET differs between apps/web/.env.local and apps/voice-agent/.env.local. Give both the same value.",
    );
  }
}

function answersOn(port) {
  return new Promise((resolve) => {
    const socket = createConnection({ host: "localhost", port });
    const finish = (answer) => {
      socket.destroy();
      resolve(answer);
    };
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });
}

async function waitForPort(port) {
  while (!stopping && !(await answersOn(port))) {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

function start({ name, label, colour, args }) {
  // Its own process group, so stopping it also reaches what pnpm starts.
  const child = spawn("pnpm", args, {
    cwd: ROOT,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: process.stdout.isTTY
      ? { ...process.env, FORCE_COLOR: "1" }
      : process.env,
  });
  const prefix = process.stdout.isTTY
    ? `\x1b[${colour}m${name.padEnd(7)}\x1b[0m |`
    : `${name.padEnd(7)} |`;
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream }).on("line", (line) =>
      console.log(`${prefix} ${line}`),
    );
  }
  child.on("exit", (code) => {
    if (stopping) return;
    console.error(
      `\nThe ${label} stopped (exit code ${code}). Stopping the rest.`,
    );
    void stop(1);
  });
  children.push(child);
}

function signalGroup(child, signal) {
  try {
    process.kill(-child.pid, signal);
    return true;
  } catch {
    return false;
  }
}

async function stop(exitCode) {
  if (stopping) return;
  stopping = true;
  console.log("\nStopping. This can take ten seconds.");
  for (const child of children) signalGroup(child, "SIGTERM");
  const deadline = Date.now() + 10_000;
  // Signal 0 only asks whether anything in the group is still alive.
  while (
    Date.now() < deadline &&
    children.some((child) => signalGroup(child, 0))
  ) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  for (const child of children) signalGroup(child, "SIGKILL");
  console.log("\nStopped. Docker services are still up: pnpm dev:all:stop.");
  process.exit(exitCode);
}

if (Number(process.versions.node.split(".")[0]) < 22) {
  fail(`Node 22 or newer is needed. This is ${process.version}.`);
}
const busy = [];
for (const { label, port } of PROGRAMS) {
  if (await answersOn(port)) busy.push(`  ${port}, for the ${label}`);
}
if (busy.length > 0) {
  fail(
    `These ports are already in use:\n${busy.join("\n")}\nIf Specify is already running, open ${DASHBOARD_URL}. Otherwise stop what uses them, then try again. Nothing was started or changed.`,
  );
}

createEnvFiles();

say("Starting Docker services.");
run(
  "docker",
  ["compose", "-f", "docker-compose.dev.yml", "up", "-d", "--wait"],
  "The Docker services did not start. Is Docker running?",
);

say("Applying database migrations.");
run(
  "pnpm",
  ["--filter", "@workspace/db", "exec", "prisma", "migrate", "deploy"],
  "The migrations failed.",
);

say("Building the workspace packages.");
run(
  "pnpm",
  [
    "exec",
    "turbo",
    "run",
    "build",
    "--ui=stream",
    "--output-logs=errors-only",
    "--filter=web^...",
    "--filter=voice-agent^...",
    "--filter=@workspace/example-staging-site^...",
  ],
  "A package did not build.",
);

if (!existsSync(DEMO_FILE)) {
  say("Creating the demo account and project.");
  run("pnpm", ["--filter", "web", "seed:demo"], "The demo seed failed.");
}
const demo = JSON.parse(readFileSync(DEMO_FILE, "utf8"));

createEnvFile("examples/staging-site/.env.local", {
  NEXT_PUBLIC_SPECIFY_PROJECT_ID: demo.projectId,
  NEXT_PUBLIC_SPECIFY_ORIGIN: DASHBOARD_URL,
});

process.on("SIGINT", () => void stop(0));
process.on("SIGTERM", () => void stop(0));

say("Starting the dashboard, the voice agent and the staging site.");
for (const program of PROGRAMS) start(program);
await Promise.all(PROGRAMS.map(({ port }) => waitForPort(port)));

if (!stopping) {
  console.log(`
Dashboard      ${demo.dashboard}
Login          ${demo.email}  ${demo.password}
Reviewer link  ${demo.reviewerLink}
Mail           http://localhost:8026

Ctrl+C stops everything except the Docker services.
`);
}
