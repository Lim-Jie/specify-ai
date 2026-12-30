import { APICallError } from "ai";
import { describe, expect, it } from "vitest";

import { readProblem } from "./provider-problem.js";

function refused(statusCode: number | undefined, body: unknown) {
  return new APICallError({
    message: "Refused.",
    url: "https://api.example.com",
    requestBodyValues: {},
    ...(statusCode !== undefined && { statusCode }),
    responseBody: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("readProblem", () => {
  it.each([
    // OpenAI, also for a plan.
    [429, { error: { code: "insufficient_quota" } }, "billing_error"],
    [
      429,
      { error: { code: "subscription_sharing_usage_limit_exceeded" } },
      "billing_error",
    ],
    [
      403,
      { error: { code: "subscription_sharing_user_not_eligible" } },
      "oauth_org_not_allowed",
    ],
    [429, { error: { code: "rate_limit_exceeded" } }, "rate_limit"],
    [404, { error: { code: "model_not_found" } }, "model_not_found"],
    // xAI answers a wrong key with this.
    [
      400,
      { error: "Incorrect API key provided: xx." },
      "authentication_failed",
    ],
    // Gemini.
    [
      400,
      [
        {
          error: {
            code: 400,
            message: "API key not valid.",
            details: [{ reason: "API_KEY_INVALID" }],
          },
        },
      ],
      "authentication_failed",
    ],
    // Z.ai.
    [
      429,
      { error: { code: "1113", message: "Insufficient balance" } },
      "billing_error",
    ],
    [
      400,
      { error: { code: "1211", message: "Unknown Model" } },
      "model_not_found",
    ],
    // Moonshot.
    [429, { error: { type: "exceeded_current_quota_error" } }, "billing_error"],
    [429, { error: { type: "engine_overloaded_error" } }, "overloaded"],
    // DeepSeek and OpenRouter.
    [402, { error: { message: "Insufficient Balance" } }, "billing_error"],
    [401, "", "authentication_failed"],
    [400, { detail: "Unsupported parameter: user" }, "invalid_request"],
    [500, "<html>", "server_error"],
    [503, "", "overloaded"],
    [undefined, "", "server_error"],
  ])("reads %s %j as %s", (status, body, failure) => {
    expect(readProblem(refused(status, body)).failure).toBe(failure);
  });

  it("logs nothing the provider says about a key", () => {
    const error = new APICallError({
      message: "Incorrect API key provided: secret-key.",
      url: "https://api.example.com",
      requestBodyValues: {},
      statusCode: 401,
    });
    expect(readProblem(error).text).toBe("401 authentication_failed");
  });
});
