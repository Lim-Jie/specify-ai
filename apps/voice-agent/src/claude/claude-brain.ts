import type {
  McpSdkServerConfigWithInstance,
  Query,
  SDKMessage,
  SDKResultMessage,
  SDKUserMessage,
} from "@anthropic-ai/claude-agent-sdk";
import type { Effort, RecordUsage, TurnRole } from "@workspace/voice-protocol";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { TransformStream } from "node:stream/web";
import { query } from "@anthropic-ai/claude-agent-sdk";

import type { UsageTotals } from "./claude-usage.js";
import type { TurnFailure } from "./spoken-failure.js";
import {
  assertOnlyPageTools,
  buildClaudeOptions,
  claudeWorkDir,
} from "./claude-options.js";
import {
  NO_USAGE,
  parsePlan,
  usageSince,
  usageTotals,
} from "./claude-usage.js";

/** Claude Code has this long to wind down a turn before it is restarted. */
const INTERRUPT_TIMEOUT_MS = 5_000;
/** A longer wait than this is said aloud instead of left as silence. */
const LONGEST_RETRY_WAIT_MS = 5_000;

type BrainInput = {
  role: TurnRole;
  /** The one it starts with. */
  model: string;
  effort: Effort;
  systemPrompt: string;
  /** One per Claude process: a server can't be connected twice. */
  createPageServer: () => McpSdkServerConfigWithInstance;
  pageToolNames: string[];
  resume: string | null;
  /** Null when Claude has nothing it may sign in with: every turn says so. */
  env: Record<string, string | undefined> | null;
  dataDir: string;
  onSessionId: (sessionId: string) => void;
  onUsage: (usage: RecordUsage) => void;
  onLog: (message: string, error?: unknown) => void;
};

export type Ask = {
  /** Switches to it first. What was said before stays known. */
  model: string;
  /** Called when the turn really starts, so it holds all that was said by then. */
  prompt: () => string;
  signal: AbortSignal;
  onText: (text: string) => void;
  /** Claude stopped talking to use a tool. */
  onToolStart: () => void;
};

export type TurnOutcome =
  | { kind: "answered" }
  | { kind: "interrupted" }
  | { kind: "failed"; failure: TurnFailure };

type Turn = Pick<Ask, "onText" | "onToolStart"> & {
  startedAt: number;
  firstTextMs: number | null;
  failure: TurnFailure | null;
  finish: () => void;
};

type Session = {
  query: Query;
  send: (text: string) => void;
};

/**
 * One Claude Code process per conversation, kept open between turns: starting
 * one takes seconds. It answers one turn at a time.
 */
export class ClaudeBrain {
  readonly #input: BrainInput;
  #session: Promise<Session> | null = null;
  #sessionId: string | null;
  #turn: Turn | null = null;
  #lastTurn: Promise<unknown> = Promise.resolve();
  /** What was already reported. Null until a resumed session tells. */
  #reported: UsageTotals | null;
  /** The plan as Claude last reported it, until a turn sends it on. */
  #plan: RecordUsage["plan"];
  #model: string;
  #unsafe = false;
  #closed = false;

  constructor(input: BrainInput) {
    this.#input = input;
    this.#model = input.model;
    this.#sessionId = input.resume;
    this.#reported = input.resume === null ? NO_USAGE : null;
  }

  /** Starts Claude Code before the first turn needs it. */
  warmUp() {
    if (this.#input.env === null) return;
    this.#open().catch((error: unknown) => {
      this.#input.onLog("Claude Code did not start.", error);
    });
  }

  ask(ask: Ask): Promise<TurnOutcome> {
    const turn = this.#lastTurn.then(() => this.#run(ask));
    this.#lastTurn = turn.catch(() => undefined);
    return turn;
  }

  async close() {
    this.#closed = true;
    const session = await this.#session?.catch(() => null);
    session?.query.close();
  }

  async #run({
    model,
    prompt,
    signal,
    ...callbacks
  }: Ask): Promise<TurnOutcome> {
    if (this.#unsafe) return { kind: "failed", failure: "unsafe" };
    if (this.#input.env === null) {
      return { kind: "failed", failure: "not_connected" };
    }
    if (signal.aborted) return { kind: "interrupted" };
    let session: Session;
    try {
      session = await this.#open();
    } catch (error) {
      this.#input.onLog("Claude Code did not start.", error);
      return { kind: "failed", failure: "unknown" };
    }
    await this.#switchTo(model, session);
    // Nothing was sent yet, so what the User said waits for the next turn.
    if (isAborted(signal)) return { kind: "interrupted" };

    const finished = Promise.withResolvers<undefined>();
    const turn: Turn = {
      ...callbacks,
      startedAt: Date.now(),
      firstTextMs: null,
      failure: null,
      finish: () => {
        finished.resolve(undefined);
      },
    };
    const stop = () => {
      void this.#stopTurn(session, turn);
    };
    this.#turn = turn;
    signal.addEventListener("abort", stop, { once: true });
    session.send(prompt());
    await finished.promise;
    signal.removeEventListener("abort", stop);

    if (isAborted(signal)) return { kind: "interrupted" };
    if (turn.failure !== null) return { kind: "failed", failure: turn.failure };
    return { kind: "answered" };
  }

  async #switchTo(model: string, session: Session) {
    if (model === this.#model) return;
    try {
      await session.query.setModel(model);
      this.#model = model;
    } catch (error) {
      // The one before answers, and its usage is counted as such.
      this.#input.onLog(`Claude Code did not switch to ${model}.`, error);
    }
  }

  /** The turn ends when Claude Code reports its result, or is closed. */
  async #stopTurn(session: Session, turn: Turn) {
    const timer = setTimeout(() => {
      if (this.#turn !== turn) return;
      this.#input.onLog("Claude Code did not stop in time. Restarting it.");
      session.query.close();
    }, INTERRUPT_TIMEOUT_MS);
    timer.unref();
    try {
      await session.query.interrupt();
    } catch (error) {
      if (this.#turn !== turn) return;
      this.#input.onLog("Claude Code could not be interrupted.", error);
      session.query.close();
    }
  }

  #open() {
    this.#session ??= this.#start();
    return this.#session;
  }

  async #start(): Promise<Session> {
    if (this.#closed) throw new Error("The conversation is over.");
    try {
      return await this.#launch(this.#sessionId);
    } catch (error) {
      this.#session = null;
      if (this.#sessionId === null) throw error;
      this.#input.onLog("The Claude session is gone. Starting afresh.", error);
    }
    this.#sessionId = null;
    this.#reported = NO_USAGE;
    try {
      return await this.#launch(null);
    } catch (error) {
      this.#session = null;
      throw error;
    }
  }

  async #launch(resume: string | null): Promise<Session> {
    const { dataDir, createPageServer, onLog, env } = this.#input;
    if (env === null) throw new Error("Claude has nothing to sign in with.");
    mkdirSync(claudeWorkDir(dataDir), { recursive: true });
    const prompts = new TransformStream<SDKUserMessage, SDKUserMessage>();
    const writer = prompts.writable.getWriter();
    const running = query({
      prompt: prompts.readable,
      options: buildClaudeOptions({
        ...this.#input,
        env,
        model: this.#model,
        resume,
        pageServer: createPageServer(),
        onStderr: (text) => {
          onLog(`Claude Code: ${text.trim()}`);
        },
      }),
    });
    const ended = this.#read(running);
    await running.initializationResult();
    this.#reported ??= await this.#totalsSoFar(running);
    void ended.then(() => {
      this.#session = null;
      this.#turn?.finish();
      this.#turn = null;
    });
    return {
      query: running,
      send: (text) => {
        writer
          .write({
            type: "user",
            message: { role: "user", content: text },
            parent_tool_use_id: null,
          })
          .catch((error: unknown) => {
            onLog("Claude Code did not take the message.", error);
            running.close();
          });
      },
    };
  }

  /** A resumed session counts from its first turn, which was reported then. */
  async #totalsSoFar(running: Query): Promise<UsageTotals> {
    try {
      const { session } =
        await running.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET(
          { skipBehaviors: true },
        );
      return usageTotals({
        modelUsage: session.model_usage,
        totalCostUsd: session.total_cost_usd,
      });
    } catch (error) {
      this.#input.onLog(
        "The earlier usage is unknown, so the next turn may count too much.",
        error,
      );
      return NO_USAGE;
    }
  }

  async #read(running: Query) {
    try {
      for await (const message of running) this.#onMessage(running, message);
    } catch (error) {
      if (!this.#closed) this.#input.onLog("Claude Code stopped.", error);
      if (this.#turn) this.#turn.failure ??= "unknown";
    }
  }

  #onMessage(running: Query, message: SDKMessage) {
    const turn = this.#turn;
    if (message.type === "rate_limit_event") {
      this.#plan = parsePlan(message.rate_limit_info) ?? this.#plan;
      return;
    }
    if (message.type === "system" && message.subtype === "init") {
      this.#checkTools(running, message);
      return;
    }
    if (!turn) return;
    if (message.type === "system" && message.subtype === "api_retry") {
      const tooLong = message.retry_delay_ms > LONGEST_RETRY_WAIT_MS;
      if (!tooLong && !message.usage_limit) return;
      turn.failure = message.usage_limit ? "rate_limit" : message.error;
      running.interrupt().catch(() => {
        running.close();
      });
    }
    if (message.type === "stream_event") onStreamEvent(turn, message.event);
    if (message.type === "assistant" && message.error) {
      turn.failure = message.error;
    }
    if (message.type === "result") this.#onResult(turn, message);
  }

  #checkTools(
    running: Query,
    init: Parameters<typeof assertOnlyPageTools>[0] & { session_id: string },
  ) {
    try {
      assertOnlyPageTools(init, this.#input.pageToolNames);
    } catch (error) {
      this.#unsafe = true;
      if (this.#turn) this.#turn.failure = "unsafe";
      this.#input.onLog("Refusing to run Claude.", error);
      running.close();
      return;
    }
    if (init.session_id === this.#sessionId) return;
    this.#sessionId = init.session_id;
    this.#input.onSessionId(init.session_id);
  }

  #onResult(turn: Turn, result: SDKResultMessage) {
    const totals = usageTotals({
      modelUsage: result.modelUsage,
      totalCostUsd: result.total_cost_usd,
    });
    const used = usageSince(this.#reported ?? NO_USAGE, totals);
    this.#reported = totals;
    this.#input.onUsage({
      id: randomUUID(),
      role: this.#input.role,
      model: this.#model,
      effort: this.#input.effort,
      ...used,
      firstTextMs: turn.firstTextMs,
      durationMs: Date.now() - turn.startedAt,
      ...(this.#plan && { plan: this.#plan }),
    });
    // Claude reports the plan only when it changes, and the dashboard dates a
    // report by the turn that brings it: an old one sent again would look new.
    this.#plan = undefined;
    if (result.is_error) turn.failure ??= "unknown";
    this.#turn = null;
    turn.finish();
  }
}

type StreamEvent = Extract<SDKMessage, { type: "stream_event" }>["event"];

function onStreamEvent(turn: Turn, event: StreamEvent) {
  if (event.type === "content_block_start") {
    if (event.content_block.type === "tool_use") turn.onToolStart();
    // Text after a tool call is a new sentence.
    const isMoreText = event.content_block.type === "text" && turn.firstTextMs;
    if (isMoreText) turn.onText(" ");
    return;
  }
  if (event.type !== "content_block_delta") return;
  if (event.delta.type !== "text_delta") return;
  turn.firstTextMs ??= Date.now() - turn.startedAt;
  turn.onText(event.delta.text);
}

/** Read through a call, since the signal changes while a turn awaits. */
function isAborted(signal: AbortSignal) {
  return signal.aborted;
}
