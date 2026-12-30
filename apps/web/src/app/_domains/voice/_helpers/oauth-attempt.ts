import { createHash, randomBytes } from "node:crypto";

/** A value nobody can guess, for the state, nonce or verifier of an attempt. */
export function makeAttemptSecret(): string {
  return randomBytes(32).toString("base64url");
}

/** An attempt is found by its state, and only the hash of that is kept. */
export function hashAttemptState(state: string): string {
  return createHash("sha256").update(state).digest("hex");
}

/** What the provider is told of the verifier (PKCE, S256). */
export function makeCodeChallenge(codeVerifier: string): string {
  return createHash("sha256").update(codeVerifier).digest("base64url");
}
