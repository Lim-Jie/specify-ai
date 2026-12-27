import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = "service-secret";
const CONVERSATION_ID = "conversation_1";
const BASE = `https://app.test/api/internal/voice/conversations/${CONVERSATION_ID}`;

const createMany = vi.fn();
const $transaction = vi.fn((run: (tx: unknown) => unknown) =>
  run({
    voiceConversation: { updateMany: () => Promise.resolve({ count: 1 }) },
    voiceMessage: { createMany },
  }),
);
vi.mock("@workspace/db", () => ({ prisma: { $transaction } }));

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
  ["an update", "", PATCH, 64 * 1024],
  ["messages", "/messages", POST_MESSAGES, 1024 * 1024],
  ["usage", "/usage", POST_USAGE, 64 * 1024],
])("the size of a request with %s", (_name, suffix, handler, maxBytes) => {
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
    },
  );
});

describe("POST /api/internal/voice/conversations/[id]/messages", () => {
  it("stores a long message", async () => {
    const text = "x".repeat(100_000);

    const response = await POST_MESSAGES(
      serviceRequest("/messages", {
        body: JSON.stringify({
          messages: [
            {
              id: "6f1c2b9e-3a4d-4c5e-8f70-1a2b3c4d5e6f",
              role: "assistant",
              text,
              at: "2026-12-01T09:00:00.000Z",
            },
          ],
        }),
      }),
      context,
    );

    expect(response.status).toBe(204);
    expect(createMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: [expect.objectContaining({ text })] }),
    );
  });
});
