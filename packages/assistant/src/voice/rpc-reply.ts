import { MAX_RPC_PAYLOAD_BYTES } from "@workspace/voice-protocol";
import type { RpcErrorCode, RpcReply } from "@workspace/voice-protocol";
import {
  cutText,
  readPageRedactor,
  withoutPageSecrets,
} from "@workspace/widget-core";

const encoder = new TextEncoder();

export function byteLength(text: string) {
  return encoder.encode(text).byteLength;
}

/** A refusal or failure the assistant can act on, thrown by a handler. */
export class PageError extends Error {
  constructor(
    readonly code: RpcErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "PageError";
  }
}

export function failure(error: unknown): RpcReply<never> {
  if (error instanceof PageError) {
    return { ok: false, code: error.code, message: error.message };
  }
  console.warn("[specify] a page call failed:", error);
  return {
    ok: false,
    code: "failed",
    message: error instanceof Error ? cutText(error.message, 300) : "Failed.",
  };
}

/**
 * The reply as sent: without the secrets of the page's address, and never above
 * what LiveKit carries.
 */
export function encodeReply(reply: RpcReply<unknown>): string {
  const payload = JSON.stringify(withoutPageSecrets(reply, readPageRedactor()));
  if (byteLength(payload) < MAX_RPC_PAYLOAD_BYTES) return payload;
  return JSON.stringify(
    failure(new PageError("failed", "The answer is too long to send.")),
  );
}
