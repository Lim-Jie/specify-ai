import type { RpcReply } from "@workspace/voice-protocol";
import {
  MAX_RPC_PAYLOAD_BYTES,
  rpcReplySchema,
} from "@workspace/voice-protocol";
import {
  createAddressRedactor,
  redactAddresses,
  withoutPageSecrets,
} from "@workspace/widget-core";
import { z } from "zod";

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

/** Where a reply names the page of the User or the assistant's own. */
const PageAddressesSchema = z.object({
  data: z.object({
    url: z.string().optional(),
    userUrl: z.string().optional(),
    aiUrl: z.string().optional(),
  }),
});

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
  readonly #secrets = createAddressRedactor();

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
      const answer = this.#withoutSecrets(JSON.parse(reply));
      return rpcReplySchema(result).parse(answer) as RpcReply<R>;
    } catch (error) {
      return failed("failed", describe(error));
    }
  }

  /**
   * An older assistant sends the addresses of its pages whole, and what it
   * reads of a page may repeat their secrets. Claude and the log get neither.
   */
  #withoutSecrets(answer: unknown) {
    const pages = PageAddressesSchema.safeParse(answer);
    for (const address of Object.values(pages.data?.data ?? {})) {
      this.#secrets.learn(address);
    }
    return withoutPageSecrets(
      withoutPageSecrets(answer, redactAddresses),
      this.#secrets.redactor(),
    );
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
