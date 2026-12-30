import type { AiSignIn } from "@workspace/voice-protocol";

import type { TurnFailure } from "../brain.js";
import type { PlanLogin } from "../login.js";

/** The dashboard makes a new token once the old one has this long to live. */
const RENEW_MS = 5 * 60_000;

/** There is nothing to sign in with, so nothing was asked of the provider. */
export class SignInError extends Error {
  override name = "SignInError";
  readonly failure: TurnFailure;

  constructor(failure: TurnFailure, message: string) {
    super(message);
    this.failure = failure;
  }
}

type PlanSignInInput = {
  login: PlanLogin;
  /** The sign-in as the dashboard has it now. */
  askAgain: () => Promise<AiSignIn | null>;
  onLog: (message: string, error?: unknown) => void;
};

/** A token lives for an hour, and a conversation can go on for longer. */
export class PlanSignIn {
  readonly #input: PlanSignInInput;
  #token: Pick<PlanLogin, "accessToken" | "expiresAt">;
  /** The Consultant and the Developer can both need one at once. */
  #renewal: Promise<void> | null = null;

  constructor(input: PlanSignInInput) {
    this.#input = input;
    this.#token = input.login;
  }

  async token() {
    if (!this.#livesFor(RENEW_MS)) {
      this.#renewal ??= this.#renew().finally(() => {
        this.#renewal = null;
      });
      await this.#renewal;
    }
    const { accessToken } = this.#token;
    if (accessToken !== null) return accessToken;
    throw new SignInError("authentication_failed", "ChatGPT is signed out.");
  }

  async #renew() {
    const { askAgain, onLog } = this.#input;
    let ai: AiSignIn | null;
    try {
      ai = await askAgain();
    } catch (error) {
      if (!this.#livesFor(0)) throw error;
      onLog("The ChatGPT token was not renewed yet.", error);
      return;
    }
    if (ai?.kind === "subscription" && ai.provider === "openai") {
      this.#token = ai;
      return;
    }
    // Another provider was chosen meanwhile, which the next conversation uses.
    if (ai !== null && this.#livesFor(0)) return;
    this.#token = { accessToken: null, expiresAt: null };
    throw new SignInError(
      "not_connected",
      "ChatGPT is not connected any more.",
    );
  }

  #livesFor(ms: number) {
    const { accessToken, expiresAt } = this.#token;
    if (accessToken === null) return false;
    return expiresAt === null || Date.parse(expiresAt) - Date.now() > ms;
  }
}
