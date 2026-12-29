import type { RecordUsage } from "@workspace/voice-protocol";
import type {
  FinishReason,
  LanguageModelUsage,
  ProviderMetadata,
  ToolResultPart,
  ToolSet,
  TypedToolCall,
} from "ai";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { streamText } from "ai";

import type { Ask, Brain, BrainInput, TurnOutcome } from "../brain.js";
import type { ProviderModels } from "./provider-models.js";
import { describeHistory } from "../claude/claude-prompt.js";
import { BrokenAnswerError, readProblem } from "./provider-problem.js";
import { readPrice } from "./provider-price.js";
import { runTool, toToolSet } from "./provider-tools.js";
import { assistantMessage, Talk } from "./talk.js";

/** A model that goes round in circles is asked for its answer after this. */
const MOST_STEPS = 20;
const ATTEMPTS = 3;
const FIRST_RETRY_MS = 500;
/** A longer wait than this is said aloud instead of left as silence. */
const LONGEST_RETRY_WAIT_MS = 5_000;
/** The longest silence of a provider, before and between its words. */
const SILENCE_MS = 45_000;
/** A model on one's own computer may first have to be loaded. */
const OWN_SILENCE_MS = 110_000;
/** A tool at work has this long to answer once the User speaks. */
const LAST_TOOL_MS = 2_000;

// Its own warnings are for the authors of an app, and end up in our log.
globalThis.AI_SDK_LOG_WARNINGS = false;

type ToolCall = TypedToolCall<ToolSet>;
type Output = ToolResultPart["output"];

const CUT_SHORT: Output = {
  type: "error-text",
  value: "The user spoke before this was done.",
};
const NOT_WHOLE = { failure: "server_error", isPassing: true } as const;
/** The User has waited long enough: they hear of it instead of a next try. */
const WENT_SILENT = { failure: "server_error", isPassing: false } as const;
const GONE_WRONG = { failure: "unknown", isPassing: false } as const;
/** What the stream says before anything came from the provider. */
const BEFORE_ANSWER: readonly string[] = ["start", "start-step"];

type Turn = Pick<Ask, "model" | "onText" | "onToolStart"> & {
  /** Aborted when the User speaks, or when the conversation is over. */
  signal: AbortSignal;
  startedAt: number;
  firstTextMs: number | null;
  used: Used;
  /** Requests the provider began to answer, and those it said the usage of. */
  begun: number;
  counted: number;
};

type Used = Pick<
  RecordUsage,
  | "inputTokens"
  | "outputTokens"
  | "cacheReadTokens"
  | "cacheCreationTokens"
  | "apiEquivalentUsd"
>;

/** Null once the answer is whole. The tools the model wants to use, otherwise. */
type Wanted = ToolCall[] | null;

type ProviderBrainInput = BrainInput & { models: ProviderModels };

/**
 * Answers over the API of any provider. It remembers nothing by itself, so what
 * was said and done is kept here and sent along with each request.
 */
export class ProviderBrain implements Brain {
  readonly #input: ProviderBrainInput;
  readonly #tools: ToolSet;
  readonly #talk = new Talk();
  readonly #closed = new AbortController();
  #model: string;
  #earlier: string;
  #lastTurn: Promise<unknown> = Promise.resolve();

  constructor(input: ProviderBrainInput) {
    this.#input = input;
    this.#model = input.model;
    this.#tools = toToolSet(input.tools, input.models.login);
    this.#earlier = describeHistory(input.history);
  }

  warmUp() {
    this.#input.models.load().catch((error: unknown) => {
      this.#input.onLog("The AI provider's code did not load.", error);
    });
  }

  ask(ask: Ask): Promise<TurnOutcome> {
    const turn = this.#lastTurn.then(() => this.#run(ask));
    this.#lastTurn = turn;
    return turn;
  }

  async close() {
    this.#closed.abort();
    await this.#lastTurn;
  }

  async #run({ prompt, signal, ...ask }: Ask): Promise<TurnOutcome> {
    const turn: Turn = {
      ...ask,
      signal: AbortSignal.any([signal, this.#closed.signal]),
      startedAt: Date.now(),
      firstTextMs: null,
      used: {
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheCreationTokens: 0,
        apiEquivalentUsd: 0,
      },
      begun: 0,
      counted: 0,
    };
    // Nothing was sent yet, so what the User said waits for the next turn.
    if (isAborted(turn.signal)) return { kind: "interrupted" };
    if (turn.model !== this.#model) {
      // What one model thought may be refused by another.
      this.#talk.forgetWork();
      this.#model = turn.model;
    }
    this.#talk.hear(this.#earlier + prompt());
    this.#earlier = "";
    try {
      await this.#answer(turn);
      if (isAborted(turn.signal)) return { kind: "interrupted" };
      return { kind: "answered" };
    } catch (error) {
      if (isAborted(turn.signal)) return { kind: "interrupted" };
      const { failure, text } = readProblem(error);
      this.#input.onLog(`The AI provider did not answer: ${text}`);
      if (failure === "invalid_request") this.#talk.forgetWork();
      return { kind: "failed", failure };
    } finally {
      this.#report(turn);
    }
  }

  async #answer(turn: Turn) {
    for (let step = 1; step <= MOST_STEPS; step += 1) {
      const wanted = await this.#step(turn, step < MOST_STEPS);
      if (wanted === null) return;
      await this.#use(wanted, turn.signal);
      if (isAborted(turn.signal)) return;
    }
    throw new BrokenAnswerError("It used tools without end.", GONE_WRONG);
  }

  /** One request, sent again when that may help and nothing was said yet. */
  async #step(turn: Turn, mayUseTools: boolean): Promise<Wanted> {
    const { models, onLog } = this.#input;
    let attempt = 1;
    for (;;) {
      const said: string[] = [];
      try {
        return await this.#request(turn, mayUseTools, said);
      } catch (error) {
        // The model has to know what the User heard.
        if (said.length > 0) this.#talk.add(assistantMessage(said.join("")));
        if (isAborted(turn.signal) || said.length > 0) throw error;
        const problem = readProblem(error);
        if (problem.refusesReasoning && models.thinkOtherwise(turn.model)) {
          continue;
        }
        const waitMs = problem.retryAfterMs ?? FIRST_RETRY_MS * attempt ** 2;
        const isTooLong = waitMs > LONGEST_RETRY_WAIT_MS;
        if (!problem.isPassing || attempt === ATTEMPTS || isTooLong) {
          throw error;
        }
        attempt += 1;
        onLog(`Asking the AI provider again: ${problem.text}`);
        await sleep(waitMs, undefined, { signal: turn.signal });
      }
    }
  }

  async #request(
    turn: Turn,
    mayUseTools: boolean,
    said: string[],
  ): Promise<Wanted> {
    const { models, systemPrompt } = this.#input;
    const isOwn = models.login.provider === "custom";
    const silenceMs = isOwn ? OWN_SILENCE_MS : SILENCE_MS;
    const result = streamText({
      ...(await models.request(turn.model)),
      instructions: systemPrompt,
      messages: this.#talk.messages,
      tools: this.#tools,
      ...(!mayUseTools && { toolChoice: "none" }),
      abortSignal: turn.signal,
      timeout: { firstChunkMs: silenceMs, chunkMs: silenceMs },
      maxRetries: 0,
      // Its own way is to print the whole request, what was said included.
      onError: () => undefined,
    });
    let isBegun = false;
    let isUsingTool = false;
    for await (const part of result.stream) {
      if (part.type === "error") throw part.error;
      if (part.type === "abort") {
        throw new BrokenAnswerError("It went silent.", WENT_SILENT);
      }
      if (!isBegun && !BEFORE_ANSWER.includes(part.type)) {
        isBegun = true;
        turn.begun += 1;
      }
      if (part.type === "text-delta" && part.text !== "") {
        // Text after a tool call is a new sentence.
        const isNew = said.length === 0 && turn.firstTextMs !== null;
        turn.firstTextMs ??= Date.now() - turn.startedAt;
        turn.onText(isNew ? ` ${part.text}` : part.text);
        said.push(part.text);
      }
      const isCall =
        part.type === "tool-input-start" || part.type === "tool-call";
      if (isCall && !isUsingTool) {
        isUsingTool = true;
        turn.onToolStart();
      }
      if (part.type === "finish-step") {
        this.#count(turn, part.usage, part.providerMetadata);
        this.#assertWhole(part.finishReason, said);
      }
    }
    const calls = await result.toolCalls;
    const isSilent = said.length === 0 && turn.firstTextMs === null;
    if (calls.length === 0 && isSilent) {
      throw new BrokenAnswerError("The answer was empty.", NOT_WHOLE);
    }
    // What it thought comes along: some providers want it back with the results.
    this.#talk.add(...(await result.responseMessages));
    return calls.length === 0 ? null : calls;
  }

  #assertWhole(reason: FinishReason, said: string[]) {
    if (reason === "stop" || reason === "tool-calls") return;
    // Some servers of one's own end an answer with a word nobody else uses.
    const isOwn = this.#input.models.login.provider === "custom";
    if (isOwn && reason === "other" && said.length > 0) return;
    const isFinal = reason === "content-filter" || reason === "length";
    throw new BrokenAnswerError(
      `The answer ended with ${reason}.`,
      isFinal ? GONE_WRONG : NOT_WHOLE,
    );
  }

  /** One after the other, as the page can show only one thing at a time. */
  async #use(calls: ToolCall[], signal: AbortSignal) {
    const content: ToolResultPart[] = [];
    for (const call of calls) {
      // It names no tool of ours, and already has its answer.
      if (call.invalid) continue;
      const { toolCallId, toolName } = call;
      const output = isAborted(signal)
        ? CUT_SHORT
        : await untilLate(runTool(this.#input.tools, call), signal);
      content.push({ type: "tool-result", toolCallId, toolName, output });
    }
    if (content.length > 0) this.#talk.add({ role: "tool", content });
  }

  #count(
    turn: Turn,
    { inputTokens, inputTokenDetails, outputTokens }: LanguageModelUsage,
    metadata: ProviderMetadata | undefined,
  ) {
    const { used } = turn;
    const { noCacheTokens, cacheReadTokens, cacheWriteTokens } =
      inputTokenDetails;
    const price = readPrice(metadata);
    const sum = used.apiEquivalentUsd;
    turn.counted += 1;
    turn.used = {
      inputTokens: used.inputTokens + (noCacheTokens ?? inputTokens ?? 0),
      outputTokens: used.outputTokens + (outputTokens ?? 0),
      cacheReadTokens: used.cacheReadTokens + (cacheReadTokens ?? 0),
      cacheCreationTokens: used.cacheCreationTokens + (cacheWriteTokens ?? 0),
      apiEquivalentUsd: price === null || sum === null ? null : sum + price,
    };
  }

  #report({ model, used, begun, counted, firstTextMs, startedAt }: Turn) {
    if (begun === 0) return;
    const { role, effort, onUsage } = this.#input;
    onUsage({
      id: randomUUID(),
      role,
      model,
      effort,
      ...used,
      // Nobody says what an answer cost that was cut off.
      apiEquivalentUsd: begun === counted ? used.apiEquivalentUsd : null,
      firstTextMs,
      durationMs: Date.now() - startedAt,
    });
  }
}

/** A tool at work when the User speaks may still say what it did. */
function untilLate(output: Promise<Output>, signal: AbortSignal) {
  return new Promise<Output>((resolve) => {
    const giveUp = () => {
      setTimeout(resolve, LAST_TOOL_MS, CUT_SHORT).unref();
    };
    signal.addEventListener("abort", giveUp, { once: true });
    void output.then((value) => {
      signal.removeEventListener("abort", giveUp);
      resolve(value);
    });
  });
}

/** Read through a call, since the signal changes while a turn awaits. */
function isAborted(signal: AbortSignal) {
  return signal.aborted;
}
