import { describe, expect, it } from "vitest";
import { describeChatGptReturn, isChatGptWelcome } from "./chatgpt-return";

describe("describeChatGptReturn", () => {
  it("explains a sign-in that changed nothing", () => {
    expect(describeChatGptReturn("expired")).toContain("Try again.");
  });

  it.each([null, "welcome", "connected", "no_plan", "toString", "<b>"])(
    "says nothing of %j",
    (outcome) => expect(describeChatGptReturn(outcome)).toBeNull(),
  );
});

describe("isChatGptWelcome", () => {
  it("is true only the first time", () => {
    expect(isChatGptWelcome("welcome")).toBe(true);
    expect(isChatGptWelcome("connected")).toBe(false);
    expect(isChatGptWelcome(null)).toBe(false);
  });
});
