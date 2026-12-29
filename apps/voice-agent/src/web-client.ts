import type {
  AiSignIn,
  ConversationBootstrap,
  LogMessages,
  RecordUsage,
  UpdateConversation,
} from "@workspace/voice-protocol";
import {
  ConversationBootstrapSchema,
  CurrentSignInSchema,
  RecordedUsageSchema,
} from "@workspace/voice-protocol";

const ATTEMPTS = 3;
const FIRST_RETRY_MS = 300;
const LONGEST_RETRY_MS = 5_000;
/**
 * Usage counts toward the limit, and the next visit resumes the Claude session
 * an update names, so both are tried again for as long as a restart of the
 * dashboard takes. The dashboard keeps a turn or an end it gets twice once.
 */
const PATIENCE_MS = 120_000;
const TIMEOUT_MS = 5_000;

export type LoggedMessage = LogMessages["messages"][number];
export type Allowance = ConversationBootstrap["allowance"];

type WebClientInput = {
  url: string;
  secret: string;
  conversationId: string;
  onError: (message: string, error: unknown) => void;
  fetchFn?: typeof fetch;
};

class RefusedError extends Error {
  override name = "RefusedError";
}

/** The only road to the dashboard's data: the agent has no database access. */
export class WebClient {
  readonly #input: WebClientInput;
  /** Writes go out one at a time, so the log keeps the order things were said. */
  #writes: Promise<void> = Promise.resolve();

  constructor(input: WebClientInput) {
    this.#input = input;
  }

  async bootstrap(): Promise<ConversationBootstrap> {
    const response = await this.#send("GET", "");
    return ConversationBootstrapSchema.parse(await response.json());
  }

  /** What the assistant runs on now, with a token that still lives. */
  async signIn(): Promise<AiSignIn | null> {
    const response = await this.#send("GET", "/sign-in");
    const answer: unknown = await response.json().catch(() => null);
    const { data } = CurrentSignInSchema.safeParse(answer);
    // Without what it says: that could quote the token.
    if (!data) throw new Error("GET /sign-in answered something else.");
    return data.ai;
  }

  /**
   * A write that still fails in the end is reported and dropped: it never
   * stops the conversation. A line of the log gets a few tries only.
   */
  logMessage(message: LoggedMessage) {
    this.#write("log a message", async () => {
      await this.#send("POST", "/messages", { messages: [message] });
    });
  }

  update(change: UpdateConversation) {
    const retryUntil = Date.now() + PATIENCE_MS;
    this.#write("update the conversation", async () => {
      await this.#send("PATCH", "", change, retryUntil);
    });
  }

  recordUsage(usage: RecordUsage, onAllowance: (next: Allowance) => void) {
    const retryUntil = Date.now() + PATIENCE_MS;
    this.#write("record the usage", async () => {
      const response = await this.#send("POST", "/usage", usage, retryUntil);
      onAllowance(RecordedUsageSchema.parse(await response.json()).allowance);
    });
  }

  /** Resolves once everything written so far was sent or given up. */
  async flush() {
    await this.#writes;
  }

  #write(what: string, send: () => Promise<void>) {
    this.#writes = this.#writes.then(send).catch((error: unknown) => {
      this.#input.onError(`Could not ${what}.`, error);
    });
  }

  /** Tried `ATTEMPTS` times, and then for as long as `retryUntil` allows. */
  async #send(method: string, path: string, body?: object, retryUntil = 0) {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.#sendOnce(method, path, body);
      } catch (error) {
        if (error instanceof RefusedError) throw error;
        const waitMs = Math.min(
          FIRST_RETRY_MS * 2 ** (attempt - 1),
          LONGEST_RETRY_MS,
        );
        const isLast = attempt >= ATTEMPTS && Date.now() + waitMs > retryUntil;
        if (isLast) throw error;
        await sleep(waitMs);
      }
    }
  }

  async #sendOnce(method: string, path: string, body?: object) {
    const { url, secret, conversationId, fetchFn = fetch } = this.#input;
    const response = await fetchFn(
      `${url}/api/internal/voice/conversations/${encodeURIComponent(conversationId)}${path}`,
      {
        method,
        headers: {
          authorization: `Bearer ${secret}`,
          ...(body && { "content-type": "application/json" }),
        },
        ...(body && { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    );
    if (response.ok) return response;
    const problem = `${method} ${path || "/"} answered ${response.status}`;
    // The same request would be refused again.
    if (response.status < 500 && response.status !== 429) {
      throw new RefusedError(problem);
    }
    throw new Error(problem);
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
