import { execFile } from "node:child_process";
import { readClaudeAuthStatus } from "../_helpers/read-claude-auth-status";
import type { ProgramSignIn } from "../_types/program-sign-in";

const TIMEOUT_MS = 5_000;

/** Null when Claude Code is not on this computer, or gave no status. */
export async function getClaudeCodeSignIn(): Promise<ProgramSignIn | null> {
  return readClaudeAuthStatus(await run(["auth", "status", "--json"]));
}

export type GetClaudeCodeSignInOutput = Awaited<
  ReturnType<typeof getClaudeCodeSignIn>
>;

// Signed out, Claude Code may still print its status, with a failing exit
// code; missing, it prints nothing. `pnpm dev:all` names the Claude Code that
// the voice agent runs, which may be the only one on the computer.
function run(args: string[]): Promise<string> {
  return new Promise((resolve) => {
    execFile(
      process.env.VOICE_CLAUDE_CODE_PATH ?? "claude",
      args,
      { timeout: TIMEOUT_MS },
      (_error, stdout) => {
        resolve(stdout);
      },
    );
  });
}
