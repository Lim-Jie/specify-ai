import { describe, expect, it } from "vitest";
import { buildSpecifyInvite, getSpecifyUrl } from "./specify-invite";

describe("getSpecifyUrl", () => {
  it("asks for the PIN on the domain of the project", () => {
    expect(getSpecifyUrl("example.com")).toBe("https://example.com/?specify");
  });

  it("uses plain HTTP and a port on localhost", () => {
    expect(getSpecifyUrl("localhost")).toBe("http://localhost:3000/?specify");
  });
});

describe("buildSpecifyInvite", () => {
  it("keeps the PIN out of the address", () => {
    expect(buildSpecifyInvite("example.com", "K7M2")).toBe(
      "Open https://example.com/?specify\nYour PIN: K7M2",
    );
  });
});
