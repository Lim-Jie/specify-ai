import {
  accessSync,
  closeSync,
  constants,
  openSync,
  readSync,
  realpathSync,
  statSync,
} from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

/** xAI's own program, as its owner installed it on this computer. */
export type GrokProgram = {
  /** Where it really is, behind any link. */
  path: string;
  /** Another one for every other build, so that each is checked. */
  stamp: string;
};

export class GrokMissingError extends Error {
  override name = "GrokMissingError";
  constructor() {
    super("The Grok program is not installed on this computer.");
  }
}

/** Null when it is not installed. */
export function findGrok(
  env: NodeJS.ProcessEnv = process.env,
): GrokProgram | null {
  const folders = [
    path.join(grokHome(env), "bin"),
    ...(env.PATH ?? "").split(path.delimiter).filter(path.isAbsolute),
  ];
  for (const folder of folders) {
    const program = readProgram(path.join(folder, "grok"));
    if (program) return program;
  }
  return null;
}

export function stampOf(file: string) {
  const real = realpathSync(file);
  const { size, mtimeMs } = statSync(real);
  return `${real}:${size}:${mtimeMs}`;
}

/** Where the program keeps the sign-in it made. */
export function grokSignInFile(env: NodeJS.ProcessEnv = process.env) {
  return env.GROK_AUTH_PATH ?? path.join(grokHome(env), "auth.json");
}

function grokHome(env: NodeJS.ProcessEnv) {
  return env.GROK_HOME ?? path.join(env.HOME ?? homedir(), ".grok");
}

function readProgram(file: string): GrokProgram | null {
  try {
    const real = realpathSync(file);
    accessSync(real, constants.X_OK);
    // A script picks the program it starts by itself, so the stamp of the
    // script would say nothing about what runs.
    if (isScript(real)) return null;
    return { path: real, stamp: stampOf(real) };
  } catch {
    return null;
  }
}

function isScript(file: string) {
  const start = Buffer.alloc(2);
  const opened = openSync(file, "r");
  try {
    readSync(opened, start, 0, start.length, 0);
  } finally {
    closeSync(opened);
  }
  return start.toString() === "#!";
}
