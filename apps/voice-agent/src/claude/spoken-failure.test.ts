import { describe, expect, it } from "vitest";

import { spokenFailure } from "./spoken-failure.js";

describe("spokenFailure", () => {
  it("sends the owner to the Console when there is no key", () => {
    expect(spokenFailure("not_connected", null)).toMatch(
      /API key in the dashboard/,
    );
  });

  it("points a refused key to the Console", () => {
    expect(spokenFailure("authentication_failed", "api-key")).toMatch(
      /check the Anthropic API key/,
    );
  });

  it("asks the local owner to sign in to Claude Code", () => {
    expect(spokenFailure("authentication_failed", "local")).toMatch(
      /claude auth login/,
    );
  });

  it("tells a spent key from a spent subscription", () => {
    expect(spokenFailure("billing_error", "api-key")).toMatch(/out of credit/);
    expect(spokenFailure("rate_limit", "local")).toMatch(/subscription/);
    expect(spokenFailure("rate_limit", "api-key")).not.toMatch(/subscription/);
  });

  it("says the same about Claude itself whatever the sign-in", () => {
    expect(spokenFailure("overloaded", "api-key")).toBe(
      spokenFailure("overloaded", "local"),
    );
    expect(spokenFailure("unknown", "local")).toMatch(/say that again/);
  });
});
