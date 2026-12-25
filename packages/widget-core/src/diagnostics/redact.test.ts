import { describe, expect, it } from "vitest";

import {
  createAddressRedactor,
  isSensitiveParam,
  redactUrl,
} from "./redact.js";

describe("isSensitiveParam", () => {
  it.each([
    "token",
    "reset_token",
    "token_hash",
    "oobCode",
    "code",
    "access-token",
    "client_secret",
    "new_password",
    "api_key",
  ])("treats %s as sensitive", (name) => {
    expect(isSensitiveParam(name)).toBe(true);
  });

  it.each(["postcode", "promocode", "tokenCount", "page", "q"])(
    "leaves %s alone",
    (name) => {
      expect(isSensitiveParam(name)).toBe(false);
    },
  );
});

describe("redactUrl", () => {
  it("hides the values of sensitive query parameters and keeps the rest", () => {
    expect(
      redactUrl(
        "https://api.example/auth/v1/verify?token_hash=abc&type=recovery&postcode=1010",
      ),
    ).toBe(
      "https://api.example/auth/v1/verify?token_hash=%5Bredacted%5D&type=recovery&postcode=1010",
    );
  });

  it("hides the values of sensitive parameters after the #", () => {
    expect(
      redactUrl(
        "https://app.example/callback#access_token=abc&expires_in=3600&refresh_token=def",
      ),
    ).toBe(
      "https://app.example/callback#access_token=%5Bredacted%5D&expires_in=3600&refresh_token=%5Bredacted%5D",
    );
  });

  it("hides them in the query of a route after the #", () => {
    expect(redactUrl("https://app.example/#/reset?oobCode=abc&lang=en")).toBe(
      "https://app.example/#/reset?oobCode=%5Bredacted%5D&lang=en",
    );
  });

  it("leaves an anchor alone, even one named like a secret", () => {
    const href = "https://docs.example/account#password-reset";
    expect(redactUrl(href)).toBe(href);
  });

  it("returns a URL with nothing to hide as it was given", () => {
    const href = "https://shop.example/search?q=a%20b#results";
    expect(redactUrl(href)).toBe(href);
  });

  it("returns an unparseable URL unchanged", () => {
    expect(redactUrl("http://[bad")).toBe("http://[bad");
  });
});

describe("createAddressRedactor", () => {
  it("hides the secrets of the address where a text repeats its query or fragment", () => {
    const redact = createAddressRedactor(
      "https://app.example/reset?token=abc&step=2#code=xyz",
    );
    expect(
      redact?.('No route matched "/reset?token=abc&step=2" or "#code=xyz".'),
    ).toBe(
      'No route matched "/reset?token=%5Bredacted%5D&step=2" or "#code=%5Bredacted%5D".',
    );
  });

  it("has nothing to do for an address without a secret", () => {
    expect(
      createAddressRedactor("https://shop.example/search?q=mug#results"),
    ).toBeNull();
  });
});
