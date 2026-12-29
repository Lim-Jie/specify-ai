import type {
  AccountInfo,
  ModelInfo,
  SDKUserMessage,
} from "@anthropic-ai/claude-agent-sdk";
import type {
  ConversationBootstrap,
  OfferedModel,
} from "@workspace/voice-protocol";
import { mkdirSync } from "node:fs";
import { ReadableStream } from "node:stream/web";
import { query } from "@anthropic-ai/claude-agent-sdk";
import Anthropic from "@anthropic-ai/sdk";
import {
  EFFORT_LEVELS,
  isClaudeModel,
  modelName,
  OfferedModelSchema,
  offerModels,
} from "@workspace/voice-protocol";

import { buildClaudeEnv, claudeWorkDir } from "./claude-options.js";

const API_TIMEOUT_MS = 10_000;
/** Claude Code takes seconds to start on a busy machine. */
const CLAUDE_CODE_TIMEOUT_MS = 60_000;

/**
 * The model of the next turn. What the User chose comes from their browser, so
 * it only counts when the dashboard offered it.
 */
export function keepOffered(
  chosen: string | undefined,
  {
    model,
    offeredModels,
  }: Pick<ConversationBootstrap, "model" | "offeredModels">,
) {
  return chosen !== undefined && offeredModels.includes(chosen)
    ? chosen
    : model;
}

/** What this server's own key for the Claude API can use. */
export async function listApiModels(apiKey: string): Promise<OfferedModel[]> {
  const claude = new Anthropic({ apiKey, timeout: API_TIMEOUT_MS });
  const { data } = await claude.models.list({ limit: 1000 });
  return offerModels(data);
}

/**
 * What Claude Code offers on the sign-in of this machine, and nothing when it
 * is signed out: its list is there all the same. It is asked no question, so
 * this uses nothing of the plan.
 */
export async function listSubscriptionModels(
  dataDir: string,
): Promise<OfferedModel[]> {
  const cwd = claudeWorkDir(dataDir);
  mkdirSync(cwd, { recursive: true });
  const running = query({
    // Open and empty: Claude Code starts, and waits for a first message.
    prompt: new ReadableStream<SDKUserMessage>(),
    options: {
      cwd,
      env: buildClaudeEnv({
        env: process.env,
        login: { kind: "local" },
        dataDir,
      }),
      tools: [],
      skills: [],
      settingSources: [],
      strictMcpConfig: true,
      permissionMode: "dontAsk",
    },
  });
  const timer = setTimeout(() => {
    running.close();
  }, CLAUDE_CODE_TIMEOUT_MS);
  try {
    const { account, models } = await running.initializationResult();
    return isSignedIn(account) ? offerClaudeCodeModels(models) : [];
  } finally {
    clearTimeout(timer);
    running.close();
  }
}

/** A sign-in with a subscription names no source, and none at all is `none`. */
export function isSignedIn({ tokenSource, apiKeySource }: AccountInfo) {
  return tokenSource !== "none" || apiKeySource !== undefined;
}

/** The rule of `offerModels`, for the list of Claude Code. */
export function offerClaudeCodeModels(
  models: readonly Pick<
    ModelInfo,
    "value" | "resolvedModel" | "supportedEffortLevels"
  >[],
): OfferedModel[] {
  const ids = models
    .filter(({ supportedEffortLevels }) =>
      EFFORT_LEVELS.every((level) => supportedEffortLevels?.includes(level)),
    )
    // A row is an alias, such as `opus`, and two can stand for one model.
    .map(({ value, resolvedModel }) => resolvedModel ?? value);
  return [...new Set(ids)].filter(isClaudeModel).flatMap((id) => {
    const { data } = OfferedModelSchema.safeParse({ id, name: modelName(id) });
    return data ? [data] : [];
  });
}
