import { MAX_RPC_PAYLOAD_BYTES } from "@workspace/voice-protocol";
import { afterEach, describe, expect, it, vi } from "vitest";

import { byteLength, encodeReply, failure, PageError } from "./rpc-reply.js";

afterEach(() => vi.restoreAllMocks());

describe("encodeReply", () => {
  it("counts bytes and not letters", () => {
    const outline = "陶".repeat(MAX_RPC_PAYLOAD_BYTES / 2);
    const reply = encodeReply({ ok: true, data: { outline } });
    expect(byteLength(reply)).toBeLessThan(MAX_RPC_PAYLOAD_BYTES);
    expect(JSON.parse(reply)).toMatchObject({ ok: false, code: "failed" });
  });

  it("sends a reply that fits as it is", () => {
    expect(JSON.parse(encodeReply({ ok: true, data: { a: 1 } }))).toEqual({
      ok: true,
      data: { a: 1 },
    });
  });
});

describe("failure", () => {
  it("keeps the code of a refusal", () => {
    expect(failure(new PageError("stale_ref", "Gone."))).toEqual({
      ok: false,
      code: "stale_ref",
      message: "Gone.",
    });
  });

  it("answers anything else as failed", () => {
    vi.spyOn(console, "warn").mockReturnValue();
    expect(failure(new TypeError("x is not a function"))).toMatchObject({
      ok: false,
      code: "failed",
    });
  });
});
