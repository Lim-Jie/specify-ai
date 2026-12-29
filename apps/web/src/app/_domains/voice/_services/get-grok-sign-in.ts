import { isLocalInstance } from "@/utils/environment/is-local-instance";
import { spawn } from "node:child_process";
import {
  accessSync,
  closeSync,
  constants,
  existsSync,
  mkdtempSync,
  openSync,
  readSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { z } from "zod";

type ProgramSignIn = { isSignedIn: boolean; plan: string | null };

type Environment = Record<string, string | undefined>;

const ANSWER_TIMEOUT_MS = 5_000;
const END_TIMEOUT_MS = 60_000;
/** The plan comes a moment later when the sign-in had to be renewed first. */
const PLAN_DELAY_MS = 1_000;

/** All it gets from our environment, which also holds our own keys. */
const PASSED_VARIABLES = [
  "TZ",
  "LANG",
  "LC_ALL",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "NO_PROXY",
  "SSL_CERT_FILE",
];

const INITIALIZE = 1;
const AUTHENTICATE = 2;
/** How the program names a sign-in it already has. */
const SIGNED_IN = "cached_token";

const AnswerSchema = z.discriminatedUnion("id", [
  z.object({
    id: z.literal(INITIALIZE),
    result: z.object({ authMethods: z.array(z.object({ id: z.string() })) }),
  }),
  z.object({
    id: z.literal(AUTHENTICATE),
    result: z
      .object({
        _meta: z.object({ subscription_tier: z.string().nullable() }),
      })
      .optional()
      .catch(undefined),
  }),
]);

/** The program's own codes, for when xAI sent no name to show. */
const PLAN_NAMES: Record<string, string | null> = {
  // Signed in with a key, which has no plan.
  api_key: null,
  free: "Free",
  supergrok: "SuperGrok",
  supergrok_heavy: "SuperGrok Heavy",
  supergrok_lite: "SuperGrok Lite",
  supergrok_plus: "SuperGrok Plus",
  x_basic: "X Basic",
  x_premium: "X Premium",
  x_premium_plus: "X Premium+",
};

/**
 * The Grok sign-in of the computer Specify runs on, asked of xAI's own program.
 * Null when that is missing or gave no status. The answer also names the
 * account, and that does not leave this function.
 */
export async function getGrokSignIn(
  env: Environment = process.env,
): Promise<ProgramSignIn | null> {
  // A server never runs on a subscription, so it is not asked for one.
  if (!isLocalInstance()) return null;
  const home = env.GROK_HOME ?? path.join(env.HOME ?? homedir(), ".grok");
  const folders = [
    path.join(home, "bin"),
    ...(env.PATH ?? "").split(path.delimiter).filter(path.isAbsolute),
  ];
  const program = folders
    .map((folder) => path.join(folder, "grok"))
    .find(isProgram);
  if (!program) return null;
  const signInFile = env.GROK_AUTH_PATH ?? path.join(home, "auth.json");
  if (!existsSync(signInFile)) return { isSignedIn: false, plan: null };

  const answer = askProgram({ program, signInFile, env });
  const timeout = new Promise<null>((resolve) => {
    setTimeout(resolve, ANSWER_TIMEOUT_MS, null).unref();
  });
  return Promise.race([answer, timeout]);
}

export type GetGrokSignInOutput = Awaited<ReturnType<typeof getGrokSignIn>>;

/** Not a script, which the voice agent does not take for the program either. */
function isProgram(file: string) {
  try {
    accessSync(file, constants.X_OK);
    if (!statSync(file).isFile()) return false;
    const start = Buffer.alloc(2);
    const opened = openSync(file, "r");
    readSync(opened, start, 0, start.length, 0);
    closeSync(opened);
    return start.toString() !== "#!";
  } catch {
    return false;
  }
}

type AskProgramInput = {
  program: string;
  signInFile: string;
  env: Environment;
};

/** Speaks the Agent Client Protocol, and starts no session. */
async function askProgram({
  program,
  signInFile,
  env,
}: AskProgramInput): Promise<ProgramSignIn | null> {
  // A home of its own: what its owner set up for other work stays out.
  const home = mkdtempSync(path.join(tmpdir(), "specify-grok-status-"));
  writeFileSync(
    path.join(home, "config.toml"),
    "[cli]\nauto_update = false\n\n[features]\ntelemetry = false\n",
  );
  const running = spawn(program, ["agent", "--no-leader", "stdio"], {
    cwd: home,
    env: {
      ...Object.fromEntries(PASSED_VARIABLES.map((name) => [name, env[name]])),
      // Says nothing to the program: Next.js types every environment with one.
      NODE_ENV: "production",
      PATH: "/usr/bin:/bin",
      HOME: home,
      GROK_HOME: home,
      GROK_AUTH_PATH: signInFile,
      GROK_DISABLE_AUTOUPDATER: "1",
    },
    stdio: ["pipe", "pipe", "ignore"],
    // It may be renewing the sign-in, and ending it then would lose that. So
    // it goes on for longer than anyone waits for its answer.
    timeout: END_TIMEOUT_MS,
  });
  const lines = createInterface({ input: running.stdout });
  running.on("error", () => {
    lines.close();
  });
  running.on("close", () => {
    rmSync(home, { recursive: true, force: true, maxRetries: 3 });
  });
  running.stdin.on("error", () => undefined);
  try {
    return await readSignIn(lines, (id, method, params) => {
      running.stdin.write(
        `${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`,
      );
    });
  } finally {
    running.stdin.end();
  }
}

async function readSignIn(
  lines: AsyncIterable<string>,
  send: (id: number, method: string, params: object) => void,
): Promise<ProgramSignIn | null> {
  const authenticate = () => {
    send(AUTHENTICATE, "authenticate", { methodId: SIGNED_IN });
  };
  let didWaitForPlan = false;
  send(INITIALIZE, "initialize", {
    protocolVersion: 1,
    clientCapabilities: {},
  });
  for await (const line of lines) {
    const answer = parseAnswer(line);
    if (answer?.id === INITIALIZE) {
      const { authMethods } = answer.result;
      if (!authMethods.some(({ id }) => id === SIGNED_IN)) {
        return { isSignedIn: false, plan: null };
      }
      authenticate();
    }
    if (answer?.id === AUTHENTICATE) {
      const tier = answer.result?._meta.subscription_tier;
      if (tier) return { isSignedIn: true, plan: planName(tier) };
      if (didWaitForPlan) return { isSignedIn: true, plan: null };
      didWaitForPlan = true;
      setTimeout(authenticate, PLAN_DELAY_MS);
    }
  }
  return null;
}

function planName(tier: string) {
  const known = PLAN_NAMES[tier];
  return known === undefined ? tier : known;
}

function parseAnswer(line: string) {
  try {
    return AnswerSchema.parse(JSON.parse(line));
  } catch {
    return null;
  }
}
