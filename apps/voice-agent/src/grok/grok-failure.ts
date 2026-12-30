import type { TurnFailure } from "../brain.js";
import { AcpError } from "./acp-connection.js";
import { GrokMissingError } from "./grok-program.js";
import {
  GrokModelError,
  GrokSignedOutError,
  UnsafeGrokError,
} from "./grok-session.js";

/** How the program says that it is signed out, and that the plan is used up. */
const AUTH_REQUIRED = -32000;
const RATE_LIMITED = -32003;

const BY_STATUS: Record<number, TurnFailure> = {
  400: "invalid_request",
  401: "authentication_failed",
  402: "billing_error",
  403: "authentication_failed",
  404: "model_not_found",
  429: "rate_limit",
  503: "overloaded",
  529: "overloaded",
};

export function grokFailure(error: unknown): TurnFailure {
  if (error instanceof UnsafeGrokError) return "unsafe";
  if (error instanceof GrokMissingError) return "not_connected";
  // Its owner can sign in again, so they are told that.
  if (error instanceof GrokSignedOutError) return "authentication_failed";
  if (error instanceof GrokModelError) return "model_not_found";
  if (!(error instanceof AcpError)) return "unknown";
  if (error.code === AUTH_REQUIRED) return "authentication_failed";
  if (error.code === RATE_LIMITED) return "rate_limit";
  if (error.httpStatus === null) return "unknown";
  return (
    BY_STATUS[error.httpStatus] ??
    (error.httpStatus >= 500 ? "server_error" : "unknown")
  );
}
