import { describe, expect, it } from "vitest";
import { buildSpecifyInvite, getSpecifyUrl } from "./specify-invite";

describe("getSpecifyUrl", () => {
  it("asks for the PIN at the site's own address", () => {
    expect(getSpecifyUrl("https://example.com")).toBe(
      "https://example.com/?specify",
    );
  });

  it("keeps the scheme and port of a local site", () => {
    expect(getSpecifyUrl("http://localhost:3101")).toBe(
      "http://localhost:3101/?specify",
    );
  });
});

describe("buildSpecifyInvite", () => {
  it("keeps the PIN out of the address", () => {
    expect(buildSpecifyInvite("https://example.com", "K7M2")).toBe(
      "Open https://example.com/?specify\nYour PIN: K7M2",
    );
  });
});
