import { describe, expect, it } from "vitest";

import { AcpError } from "./acp-connection.js";
import { grokFailure } from "./grok-failure.js";
import { GrokMissingError } from "./grok-program.js";
import {
  GrokModelError,
  GrokSignedOutError,
  UnsafeGrokError,
} from "./grok-session.js";

const refused = (code: number, status: number | null = null) =>
  new AcpError("session/prompt", code, status);

describe("grokFailure", () => {
  it.each([
    [new UnsafeGrokError("It has a terminal."), "unsafe"],
    [new GrokMissingError(), "not_connected"],
    [new GrokSignedOutError(), "authentication_failed"],
    [new GrokModelError("grok-1"), "model_not_found"],
    [refused(-32000), "authentication_failed"],
    [refused(-32003), "rate_limit"],
    [refused(-32603, 401), "authentication_failed"],
    [refused(-32603, 402), "billing_error"],
    [refused(-32603, 404), "model_not_found"],
    [refused(-32603, 500), "server_error"],
    [refused(-32603, 503), "overloaded"],
    [refused(-32603), "unknown"],
    [new Error("Grok ended with code 1."), "unknown"],
  ] as const)("%s is %s", (error, failure) => {
    expect(grokFailure(error)).toBe(failure);
  });
});
