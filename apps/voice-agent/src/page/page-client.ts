import type { RpcReply } from "@workspace/voice-protocol";
import type { z } from "zod";
import {
  MAX_RPC_PAYLOAD_BYTES,
  rpcReplySchema,
} from "@workspace/voice-protocol";

/** A reload takes a few seconds. After this, the User is taken as away. */
const RELOAD_WAIT_MS = 8_000;
const DEFAULT_TIMEOUT_MS = 10_000;

const TIMEOUTS_MS: Partial<Record<string, number>> = {
  "page.context": 2_000,
  // These load a page.
  "page.openLink": 20_000,
  "page.goTo": 20_000,
  "page.goToUser": 20_000,
  "page.inspect": 15_000,
  // Takes a picture of the page before it changes it.
  "page.tryChanges": 30_000,
  // Takes the screenshot.
  "comment.draft": 30_000,
  // Uploads it.
  "comment.save": 30_000,
};

type PageMethod<P, R> = {
  method: string;
  params: z.ZodType<P>;
  result: z.ZodType<R>;
};

type PageClientInput = {
  /** Sends one request to the User's browser. */
  send: (request: {
    method: string;
    payload: string;
    timeoutMs: number;
  }) => Promise<string>;
  /** Resolves to whether the User is, or came back, in the room in time. */
  waitForUser: (timeoutMs: number) => Promise<boolean>;
};

export class PageClient {
  readonly #input: PageClientInput;

  constructor(input: PageClientInput) {
    this.#input = input;
  }

  /** Never throws: Claude gets to read what went wrong. */
  async request<P, R>(
    { method, params: paramsSchema, result }: PageMethod<P, R>,
    params: P,
  ): Promise<RpcReply<R>> {
    const checked = paramsSchema.safeParse(params);
    if (!checked.success) {
      return failed("invalid_params", checked.error.issues[0]?.message ?? "");
    }
    const payload = JSON.stringify(checked.data);
    if (Buffer.byteLength(payload) > MAX_RPC_PAYLOAD_BYTES) {
      return failed("invalid_params", "This is too long. Make it shorter.");
    }
    if (!(await this.#input.waitForUser(RELOAD_WAIT_MS))) {
      return failed("failed", "The user's page is not connected.");
    }
    const timeoutMs = TIMEOUTS_MS[method] ?? DEFAULT_TIMEOUT_MS;
    try {
      const reply = await this.#input.send({ method, payload, timeoutMs });
      return rpcReplySchema(result).parse(JSON.parse(reply)) as RpcReply<R>;
    } catch (error) {
      return failed("failed", describe(error));
    }
  }
}

function failed(code: "invalid_params" | "failed", message: string) {
  return { ok: false, code, message } as const;
}

function describe(error: unknown) {
  return error instanceof Error
    ? error.message.slice(0, 300)
    : "Unknown error.";
}
