import { describe, expect, it } from "vitest";

import { isAccessRequested, withoutAccessParam } from "./token.js";

describe("isAccessRequested", () => {
  it.each([
    "https://example.com/?specify",
    "https://example.com/?specify=",
    "https://example.com/pricing?tab=2&specify#plans",
  ])("knows an address that asks for a PIN: %s", (href) => {
    expect(isAccessRequested(href)).toBe(true);
  });

  it.each([
    "https://example.com/",
    "https://example.com/specify",
    "https://example.com/?specify=blue",
  ])("leaves any other address to the site: %s", (href) => {
    expect(isAccessRequested(href)).toBe(false);
  });
});

describe("withoutAccessParam", () => {
  it("keeps the rest of the address", () => {
    expect(
      withoutAccessParam("https://example.com/pricing?tab=2&specify#plans"),
    ).toBe("https://example.com/pricing?tab=2#plans");
  });

  it("does not touch an address without it, not even its encoding", () => {
    const href = "https://example.com/?q=a%20b&specify=blue";
    expect(withoutAccessParam(href)).toBe(href);
  });
});
