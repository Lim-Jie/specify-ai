import type { AiSignIn, Effort } from "@workspace/voice-protocol";

import type { Brain, BrainInput } from "./brain.js";
import type { Login } from "./login.js";
import { ClaudeBrain } from "./claude/claude-brain.js";
import { buildClaudeEnv } from "./claude/claude-options.js";
import { GrokBrain } from "./grok/grok-brain.js";
import { ProviderBrain } from "./providers/provider-brain.js";
import { ProviderModels } from "./providers/provider-models.js";

type BrainsInput = {
  /** Null when there is nothing to run on. */
  login: Login | null;
  effort: Effort;
  dataDir: string;
  /** The sign-in as the dashboard has it now. */
  askAgain: () => Promise<AiSignIn | null>;
  onLog: BrainInput["onLog"];
};

type CreateBrainInput = Omit<BrainInput, "effort" | "onLog"> & {
  /** The Claude session of the last visit. No other provider keeps one. */
  resume: string | null;
  onSessionId: (sessionId: string) => void;
};

/**
 * Makes the brains of one conversation. All of them sign in the same way, and
 * count toward the same bill.
 */
export function brainsOf({
  login,
  askAgain,
  ...shared
}: BrainsInput): (input: CreateBrainInput) => Brain {
  if (login === null) return () => NOT_CONNECTED;
  if (login.provider === "anthropic") {
    const { dataDir } = shared;
    const env = buildClaudeEnv({ env: process.env, login, dataDir });
    return (input) => new ClaudeBrain({ ...shared, ...input, env });
  }
  if (login.kind === "local") {
    return (input) => new GrokBrain({ ...shared, ...input });
  }
  const models = new ProviderModels({ ...shared, login, askAgain });
  return (input) => new ProviderBrain({ ...shared, ...input, models });
}

const NOT_CONNECTED: Brain = {
  warmUp: () => undefined,
  ask: () => Promise.resolve({ kind: "failed", failure: "not_connected" }),
  close: () => Promise.resolve(),
};
