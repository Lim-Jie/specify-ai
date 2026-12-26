import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = "service-secret";
const CONVERSATION_ID = "conversation_1";
const BASE = `https://app.test/api/internal/voice/conversations/${CONVERSATION_ID}`;

const services = vi.hoisted(() => ({
  updateVoiceConversation: vi.fn(),
  createVoiceMessages: vi.fn(),
  createVoiceUsage: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/app/api/internal/voice/_services/update-voice-conversation", () => ({
  updateVoiceConversation: services.updateVoiceConversation,
}));
vi.mock("@/app/api/internal/voice/_services/create-voice-messages", () => ({
  createVoiceMessages: services.createVoiceMessages,
}));
vi.mock("@/app/api/internal/voice/_services/create-voice-usage", () => ({
  createVoiceUsage: services.createVoiceUsage,
}));

const { PATCH } = await import("./route");
const { POST: POST_MESSAGES } = await import("./messages/route");
const { POST: POST_USAGE } = await import("./usage/route");

const context = { params: Promise.resolve({ id: CONVERSATION_ID }) };

function serviceRequest(
  suffix: string,
  init: { body: BodyInit; headers?: Record<string, string> },
) {
  return new NextRequest(`${BASE}${suffix}`, {
    method: suffix === "" ? "PATCH" : "POST",
    body: init.body,
    headers: { ...init.headers, authorization: `Bearer ${SECRET}` },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("VOICE_SERVICE_SECRET", SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe.each([
  ["PATCH a conversation", "", PATCH, 64 * 1024],
  ["POST its messages", "/messages", POST_MESSAGES, 1024 * 1024],
  ["POST its usage", "/usage", POST_USAGE, 64 * 1024],
])("the size of %s", (_name, suffix, handler, maxBytes) => {
  it.each(oversizedBodies(maxBytes))(
    `refuses a body above ${maxBytes / 1024} KiB that %s`,
    async (_case, oversized) => {
      const response = await handler(
        serviceRequest(suffix, oversized()),
        context,
      );

      expect(response.status).toBe(413);
      await expect(response.json()).resolves.toEqual({
        error: "The request is too large.",
      });
      for (const service of Object.values(services)) {
        expect(service).not.toHaveBeenCalled();
      }
    },
  );
});

it("stores what the voice agent sends", async () => {
  const message = {
    id: "6f1c2b9e-3a4d-4c5e-8f70-1a2b3c4d5e6f",
    role: "assistant",
    text: "x".repeat(100_000),
    at: "2026-12-01T09:00:00.000Z",
  };

  const response = await POST_MESSAGES(
    serviceRequest("/messages", {
      body: JSON.stringify({ messages: [message] }),
    }),
    context,
  );

  expect(response.status).toBe(204);
  expect(services.createVoiceMessages).toHaveBeenCalledWith({
    conversationId: CONVERSATION_ID,
    messages: [message],
  });
});
