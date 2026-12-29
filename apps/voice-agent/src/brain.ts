import type { SDKAssistantMessageError } from "@anthropic-ai/claude-agent-sdk";
import type {
  ConversationBootstrap,
  Effort,
  RecordUsage,
  TurnRole,
} from "@workspace/voice-protocol";

import type { Tools } from "./page/page-tools.js";

/**
 * What thinks for the assistant, whichever provider runs it. The Consultant and
 * the Developer have one each. It answers one turn at a time and remembers the
 * turns before.
 */
export type Brain = {
  /** Starts what takes time before the first turn needs it. Never throws. */
  warmUp: () => void;
  /** Never rejects: whatever goes wrong is a `failed` outcome. */
  ask: (ask: Ask) => Promise<TurnOutcome>;
  close: () => Promise<void>;
};

/** What every brain is made with. */
export type BrainInput = {
  role: TurnRole;
  /** The one it starts with. */
  model: string;
  effort: Effort;
  systemPrompt: string;
  /** All it may use. The pages it reads are untrusted, so never anything more. */
  tools: Tools;
  /** What was said on earlier visits, for one that has no session to resume. */
  history: NonNullable<ConversationBootstrap["history"]>;
  /** Once per turn, a cut off or failed one included if it used anything. */
  onUsage: (usage: RecordUsage) => void;
  /** Never given a key, a token or an object that may carry one. */
  onLog: (message: string, error?: unknown) => void;
};

export type Ask = {
  /** Switches to it first. What was said before stays known. */
  model: string;
  /** Called when the turn really starts, so it holds all that was said by then. */
  prompt: () => string;
  /** Aborted when the User speaks over the answer: stop at once. */
  signal: AbortSignal;
  onText: (text: string) => void;
  /** It stopped talking to use a tool. */
  onToolStart: () => void;
};

export type TurnOutcome =
  | { kind: "answered" }
  | { kind: "interrupted" }
  | { kind: "failed"; failure: TurnFailure };

/**
 * Why a turn gave no answer. `unsafe` is our own refusal to run, and
 * `not_connected` means there is nothing to sign in with.
 */
export type TurnFailure = SDKAssistantMessageError | "unsafe" | "not_connected";
