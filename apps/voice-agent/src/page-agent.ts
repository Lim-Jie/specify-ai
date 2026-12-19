import { ReadableStream } from "node:stream/web";
import { FlushSentinel, llm, voice } from "@livekit/agents";

export type Reply = {
  say: (text: string) => void;
  /** Speaks what was said so far without waiting for more. */
  flush: () => void;
};

type Think = (
  chatCtx: llm.ChatContext,
  reply: Reply,
  signal: AbortSignal,
) => Promise<void>;

/** The text of a whole turn, or null when more of it is on its way. */
type CompleteTurn = (text: string) => string | null;

/** LiveKit's ears and voice, with the thinking step handed to `think`. */
export class PageAgent extends voice.Agent {
  readonly #think: Think;
  readonly #completeTurn: CompleteTurn;

  constructor(input: { think: Think; completeTurn: CompleteTurn }) {
    // Claude Code holds the real prompt, see `claude-prompt.ts`.
    super({ instructions: "" });
    this.#think = input.think;
    this.#completeTurn = input.completeTurn;
  }

  override onUserTurnCompleted(_: llm.ChatContext, message: llm.ChatMessage) {
    const text = this.#completeTurn(message.textContent ?? "");
    // LiveKit then forgets this turn, and answers the next one.
    if (text === null) return Promise.reject(new voice.StopResponse());
    message.content = [text];
    return Promise.resolve();
  }

  override llmNode(chatCtx: llm.ChatContext) {
    return Promise.resolve(
      streamReply((reply, signal) => this.#think(chatCtx, reply, signal)),
    );
  }
}

/** Cancelling the stream, as LiveKit does on a barge-in, aborts the signal. */
export function streamReply(
  produce: (reply: Reply, signal: AbortSignal) => Promise<void>,
) {
  const stop = new AbortController();
  return new ReadableStream<string | FlushSentinel>({
    start(controller) {
      const push = (chunk: string | FlushSentinel) => {
        if (!stop.signal.aborted) controller.enqueue(chunk);
      };
      const reply: Reply = {
        say: push,
        flush: () => {
          push(FlushSentinel);
        },
      };
      produce(reply, stop.signal).then(
        () => {
          if (!stop.signal.aborted) controller.close();
        },
        (error: unknown) => {
          if (!stop.signal.aborted) controller.error(error);
        },
      );
    },
    cancel() {
      stop.abort();
    },
  });
}

/** LiveKit answers only when it has a model, though `llmNode` never uses it. */
export class UnusedLlm extends llm.LLM {
  label() {
    return "specify.UnusedLlm";
  }

  chat(): llm.LLMStream {
    throw new Error("Claude answers through PageAgent.");
  }
}
