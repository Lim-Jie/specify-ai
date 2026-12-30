import { randomUUID } from "node:crypto";

import type { Ask, Brain, BrainInput, TurnOutcome } from "../brain.js";
import type { GrokProgram } from "./grok-program.js";
import type { GrokSessionInput, GrokTurn } from "./grok-session.js";
import type { UsedTokens } from "./grok-usage.js";
import type { Said } from "./grok-prompt.js";
import { asData } from "../claude/claude-prompt.js";
import { assertHeld } from "./grok-check.js";
import { grokFailure } from "./grok-failure.js";
import { findGrok, GrokMissingError, grokSignInFile } from "./grok-program.js";
import {
  asText,
  withHistory,
  withToolGuide,
  WRONG_TOOL,
} from "./grok-prompt.js";
import { GrokSession } from "./grok-session.js";
import { sumUsage } from "./grok-usage.js";

/** The program has this long to wind down a turn before it is restarted. */
const CANCEL_TIMEOUT_MS = 5_000;
/** How often one turn is put right before it counts as failed. */
const MOST_CORRECTIONS = 2;
/** As many as the dashboard hands over. */
const LONGEST_HISTORY = 60;

/** What a test puts its own in for. */
type GrokBrainParts = {
  findProgram: () => GrokProgram | null;
  assertHeld: (program: GrokProgram) => Promise<void>;
  signIn: Pick<GrokSessionInput, "signInFile" | "servers">;
};

/**
 * Grok on the subscription of this computer's owner, through xAI's own program
 * and its sign-in. One run per conversation, kept open between turns. It
 * answers one turn at a time.
 */
export class GrokBrain implements Brain {
  readonly #input: BrainInput;
  readonly #parts: GrokBrainParts;
  /** What a new run has to be told. */
  #said: Said[];
  #session: Promise<GrokSession> | null = null;
  #isFresh = true;
  #lastTurn: Promise<unknown> = Promise.resolve();
  #model: string;
  #isUnsafe = false;
  #isClosed = false;

  constructor(
    input: BrainInput,
    parts: GrokBrainParts = {
      findProgram: findGrok,
      assertHeld,
      signIn: { signInFile: grokSignInFile() },
    },
  ) {
    this.#input = input;
    this.#parts = parts;
    this.#model = input.model;
    this.#said = input.history.map(({ role, text }) => ({
      role,
      text: asData(text),
    }));
  }

  /** Checks and starts the program before the first turn needs it. */
  warmUp() {
    this.#open().catch((error: unknown) => {
      this.#input.onLog("Grok did not start.", error);
    });
  }

  ask(ask: Ask): Promise<TurnOutcome> {
    const turn = this.#lastTurn.then(() => this.#run(ask));
    this.#lastTurn = turn.catch(() => undefined);
    return turn;
  }

  async close() {
    this.#isClosed = true;
    const session = await this.#session?.catch(() => null);
    await session?.close();
  }

  async #run(ask: Ask): Promise<TurnOutcome> {
    if (this.#isUnsafe) return { kind: "failed", failure: "unsafe" };
    if (ask.signal.aborted) return { kind: "interrupted" };
    try {
      const session = await this.#open(ask.model);
      await this.#switchTo(ask.model, session);
      // Nothing was sent yet, so what the User said waits for the next turn.
      if (isAborted(ask.signal)) return { kind: "interrupted" };
      return await this.#answer(ask, session);
    } catch (error) {
      if (isAborted(ask.signal)) return { kind: "interrupted" };
      this.#input.onLog("Grok did not answer.", error);
      return { kind: "failed", failure: grokFailure(error) };
    }
  }

  async #answer(ask: Ask, session: GrokSession): Promise<TurnOutcome> {
    const { signal } = ask;
    const prompt = ask.prompt();
    const first = this.#isFresh ? withHistory(prompt, this.#said) : prompt;
    this.#isFresh = false;
    const turn = new Turn(ask);
    const stop = () => {
      void this.#cancel(session, turn);
    };
    signal.addEventListener("abort", stop, { once: true });
    try {
      const stopReason = await this.#promptUntilDone(session, first, turn);
      if (isAborted(signal)) return { kind: "interrupted" };
      if (stopReason === "end_turn") return { kind: "answered" };
      this.#input.onLog(`Grok stopped with ${stopReason}.`);
      return {
        kind: "failed",
        failure: stopReason === "max_tokens" ? "max_output_tokens" : "unknown",
      };
    } finally {
      turn.finish();
      signal.removeEventListener("abort", stop);
      this.#remember(prompt, turn.said);
      this.#report(turn);
    }
  }

  /** Asking for a tool that is not there ends the turn, so it is told to go on. */
  async #promptUntilDone(session: GrokSession, first: string, turn: Turn) {
    let text = asText(first);
    for (let corrections = 0; ; corrections += 1) {
      const { stopReason, didRefuseCall } = await session.prompt(text, turn);
      const canGoOn = didRefuseCall && stopReason === "cancelled";
      if (!canGoOn || turn.isAborted || corrections === MOST_CORRECTIONS) {
        return stopReason;
      }
      text = WRONG_TOOL;
    }
  }

  async #cancel(session: GrokSession, turn: Turn) {
    session.cancel();
    const timer = setTimeout(() => {
      this.#input.onLog("Grok did not stop in time. Restarting it.");
      session.kill(new Error("Grok did not stop in time."));
    }, CANCEL_TIMEOUT_MS);
    await turn.finished;
    clearTimeout(timer);
  }

  async #switchTo(model: string, session: GrokSession) {
    if (model === this.#model) return;
    await session.useModel(model);
    this.#model = model;
    await this.#useEffort(session);
  }

  /** It answers without as well, only slower or quicker. */
  async #useEffort(session: GrokSession) {
    try {
      await session.useEffort(this.#model, this.#input.effort);
    } catch (error) {
      this.#input.onLog("Grok did not take the effort.", error);
    }
  }

  #open(model = this.#model) {
    this.#session ??= this.#start(model);
    return this.#session;
  }

  async #start(model: string) {
    try {
      this.#assertOpen();
      const program = this.#parts.findProgram();
      if (!program) throw new GrokMissingError();
      await this.#parts.assertHeld(program);
      this.#assertOpen();
      const { systemPrompt, tools } = this.#input;
      const session = await GrokSession.open({
        program,
        ...this.#parts.signIn,
        systemPrompt: withToolGuide(systemPrompt, tools),
        tools,
        model,
        onUnsafe: (error) => {
          this.#isUnsafe = true;
          this.#input.onLog("Refusing to run Grok.", error);
        },
      });
      this.#model = model;
      this.#isFresh = true;
      void session.ended.then(async () => {
        this.#session = null;
        await session.close();
      });
      await this.#useEffort(session);
      return session;
    } catch (error) {
      this.#session = null;
      throw error;
    }
  }

  #assertOpen() {
    if (this.#isClosed) throw new Error("The conversation is over.");
  }

  #remember(prompt: string, answer: string) {
    this.#said.push({ role: "user", text: prompt });
    if (answer !== "") {
      this.#said.push({ role: "assistant", text: asData(answer) });
    }
    this.#said = this.#said.slice(-LONGEST_HISTORY);
  }

  #report(turn: Turn) {
    const used = sumUsage(turn.used);
    if (!used) return;
    this.#input.onUsage({
      id: randomUUID(),
      role: this.#input.role,
      model: this.#model,
      effort: this.#input.effort,
      ...used,
      firstTextMs: turn.firstTextMs,
      durationMs: Date.now() - turn.startedAt,
    });
  }
}

/** One turn as it is said. */
class Turn implements GrokTurn {
  readonly startedAt = Date.now();
  readonly used: UsedTokens[] = [];
  readonly finished: Promise<void>;
  readonly finish: () => void;
  firstTextMs: number | null = null;
  said = "";
  readonly #ask: Pick<Ask, "signal" | "onText" | "onToolStart">;
  #isAfterTool = false;

  constructor(ask: Pick<Ask, "signal" | "onText" | "onToolStart">) {
    this.#ask = ask;
    const finished = Promise.withResolvers<undefined>();
    this.finished = finished.promise;
    this.finish = () => {
      finished.resolve(undefined);
    };
  }

  onText = (text: string) => {
    if (this.#ask.signal.aborted) return;
    // Text after a tool call is a new sentence.
    const words = this.#isAfterTool && this.said !== "" ? ` ${text}` : text;
    this.#isAfterTool = false;
    this.firstTextMs ??= Date.now() - this.startedAt;
    this.said += words;
    this.#ask.onText(words);
  };

  onToolStart = () => {
    this.#isAfterTool = true;
    if (!this.#ask.signal.aborted) this.#ask.onToolStart();
  };

  onUsage = (usage: UsedTokens) => {
    this.used.push(usage);
  };

  get isAborted() {
    return this.#ask.signal.aborted;
  }
}

/** Read through a call, since the signal changes while a turn awaits. */
function isAborted(signal: AbortSignal) {
  return signal.aborted;
}
