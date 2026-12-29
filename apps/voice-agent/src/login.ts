import type {
  AiProvider,
  ConversationBootstrap,
} from "@workspace/voice-protocol";

import type { ClaudeLogin } from "./claude/claude-options.js";
import type { Config } from "./config.js";
import { chooseClaudeLogin } from "./claude/claude-options.js";

type KeyLogin = {
  kind: "api-key";
  /** Claude has a program of its own. */
  provider: Exclude<AiProvider, "anthropic">;
  /** Null for an address of one's own that asks for none. */
  apiKey: string | null;
  /** Null for all but an address of one's own. */
  baseUrl: string | null;
};

/** A ChatGPT plan. The dashboard keeps the sign-in, and lends its token. */
export type PlanLogin = {
  kind: "plan";
  provider: "openai";
  /** Null once OpenAI has ended the sign-in: somebody has to sign in again. */
  accessToken: string | null;
  expiresAt: string | null;
};

/** What answers over the provider's own API. */
export type ProviderLogin = KeyLogin | PlanLogin;

/** What the assistant runs on. */
export type Login =
  | (ClaudeLogin & { provider: "anthropic" })
  | ProviderLogin
  /** The sign-in of Grok's own program on this machine. */
  | { kind: "local"; provider: "xai" };

type Chosen = Pick<
  ConversationBootstrap,
  "ai" | "anthropicApiKey" | "claudeSubscription"
>;
type Own = Pick<Config, "anthropicApiKey" | "canUseLocalLogin">;

/**
 * Null when there is nothing to run on. What the Organization chose is all that
 * counts once it is not Claude: this server's own key never stands in for it.
 */
export function chooseLogin(chosen: Chosen, own: Own): Login | null {
  const { ai } = chosen;
  if (!ai || ai.provider === "anthropic") {
    const login = chooseClaudeLogin({
      ...claudeSignIn(chosen),
      serverKey: own.anthropicApiKey,
      canUseLocalLogin: own.canUseLocalLogin,
    });
    return login && { provider: "anthropic", ...login };
  }
  // Both are for the owner of this computer only. A server has to refuse them
  // by itself: it must not be sent to addresses inside its own network.
  const isPersonal = ai.kind === "subscription" || ai.provider === "custom";
  if (isPersonal && !own.canUseLocalLogin) return null;
  if (ai.kind === "api_key") {
    const { provider, apiKey, baseUrl } = ai;
    const isWhole = provider === "custom" ? baseUrl !== null : apiKey !== null;
    return isWhole ? { kind: "api-key", provider, apiKey, baseUrl } : null;
  }
  if (ai.provider === "xai") return { kind: "local", provider: "xai" };
  const { accessToken, expiresAt } = ai;
  return { kind: "plan", provider: "openai", accessToken, expiresAt };
}

/** A dashboard older than `ai` says it in fields of Claude's own. */
function claudeSignIn({ ai, anthropicApiKey, claudeSubscription }: Chosen) {
  if (ai === undefined) {
    return { organizationKey: anthropicApiKey, claudeSubscription };
  }
  return {
    organizationKey: ai?.kind === "api_key" ? ai.apiKey : null,
    claudeSubscription: ai?.kind === "subscription",
  };
}
