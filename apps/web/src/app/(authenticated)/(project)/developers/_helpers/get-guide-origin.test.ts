import { describe, expect, it } from "vitest";
import { getGuideOrigin, getGuideVoiceAddress } from "./get-guide-origin";

describe("getGuideOrigin", () => {
  it("shows a customer the address their dashboard runs on", () => {
    expect(getGuideOrigin("https://specify.acme.com")).toBe(
      "https://specify.acme.com",
    );
  });

  it.each(["http://localhost:3100", "http://127.0.0.1:3000", ""])(
    "shows the product's address in place of %j",
    (origin) => {
      expect(getGuideOrigin(origin)).toBe("https://specify.ai");
    },
  );
});

describe("getGuideVoiceAddress", () => {
  it("keeps the address of a public voice server", () => {
    expect(getGuideVoiceAddress("wss://voice.acme.com")).toBe(
      "wss://voice.acme.com",
    );
  });

  it("shows the product's address in place of one on localhost", () => {
    expect(getGuideVoiceAddress("ws://localhost:7880")).toBe(
      "wss://*.specify.ai",
    );
  });

  it("has none without a voice server", () => {
    expect(getGuideVoiceAddress(null)).toBeNull();
  });
});
