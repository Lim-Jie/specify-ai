import { beforeEach, describe, expect, it } from "vitest";

import { readSession, writeSession } from "./session-store.js";
import type { StoredSession } from "./session-store.js";

const SESSION: StoredSession = {
  projectId: "proj_1",
  conversationId: "conversation_1",
  open: true,
  muted: false,
  aiUrl: "https://shop.example/cart?page=2",
  lines: [],
};

beforeEach(() => window.sessionStorage.clear());

describe("writeSession", () => {
  it("keeps the conversation and the page of the assistant for the next page", () => {
    writeSession(SESSION);
    expect(readSession("proj_1")).toEqual(SESSION);
  });

  it("does not keep the address of a page that carries a secret", () => {
    writeSession({
      ...SESSION,
      aiUrl: "https://shop.example/reset?reset_token=abc",
    });
    expect(readSession("proj_1")).toEqual({ ...SESSION, aiUrl: null });
  });
});
