import type { ProgramSignIn } from "../_types/program-sign-in";

/** Null when the `grok` program is not on this computer, or gave no status. */
export function getGrokSignIn(): Promise<ProgramSignIn | null> {
  return Promise.resolve(null);
}

export type GetGrokSignInOutput = Awaited<ReturnType<typeof getGrokSignIn>>;
