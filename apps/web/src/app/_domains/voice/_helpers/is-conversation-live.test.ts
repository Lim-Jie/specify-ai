import { describe, expect, it } from "vitest";
import { isConversationLive } from "./is-conversation-live";

const now = Date.parse("2026-12-21T10:00:00Z");

describe("isConversationLive", () => {
  it("holds while something happened in the last ten minutes", () => {
    expect(isConversationLive(new Date("2026-12-21T09:55:00Z"), now)).toBe(
      true,
    );
  });

  it("ends for a conversation that went quiet without being ended", () => {
    expect(isConversationLive(new Date("2026-12-21T09:50:00Z"), now)).toBe(
      false,
    );
  });

  it("is false without an open conversation", () => {
    expect(isConversationLive(null, now)).toBe(false);
  });
});
