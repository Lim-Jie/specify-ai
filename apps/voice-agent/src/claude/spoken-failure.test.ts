import { describe, expect, it } from "vitest";

import { spokenFailure } from "./spoken-failure.js";

describe("spokenFailure", () => {
  it("asks the owner to connect Claude when there is no key", () => {
    expect(spokenFailure("not_connected", null)).toMatch(
      /connect Claude in the Specify dashboard/,
    );
  });

  it("points a refused key to the dashboard", () => {
    expect(spokenFailure("authentication_failed", "api-key")).toMatch(
      /check the Claude API key in the Specify dashboard/,
    );
  });

  it("points a refused server key to the server, which the dashboard can't show", () => {
    for (const failure of ["authentication_failed", "billing_error"] as const) {
      const spoken = spokenFailure(failure, "server-key");
      expect(spoken).toMatch(/Specify server/);
      expect(spoken).not.toMatch(/dashboard/);
    }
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

  it("does not ask for a request again that Claude refused as invalid", () => {
    const spoken = spokenFailure("invalid_request", "api-key");
    expect(spoken).toMatch(/tell the site's owner/);
    expect(spoken).not.toMatch(/again/);
  });

  it("says the same about Claude itself whatever the sign-in", () => {
    expect(spokenFailure("overloaded", "api-key")).toBe(
      spokenFailure("overloaded", "local"),
    );
    expect(spokenFailure("unknown", "local")).toMatch(/say that again/);
  });
});
