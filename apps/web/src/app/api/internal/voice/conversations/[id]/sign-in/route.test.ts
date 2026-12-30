import {
  connectionRow,
  makeAssistantDb,
} from "@/app/_domains/voice/_helpers/assistant-db-test-double";
import { aiKeyCipher } from "@/app/_domains/voice/_services/ai-key-crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const stored = vi.hoisted(() => ({ prisma: {} as Record<string, unknown> }));
vi.mock("@workspace/db", () => stored);

const { GET } = await import("./route");

const SECRET = "service-secret";
const ask = (secret = SECRET) =>
  GET(
    new Request("https://app.test/api/internal/voice/conversations/c/sign-in", {
      headers: { authorization: `Bearer ${secret}` },
    }),
    { params: Promise.resolve({ id: "conversation_1" }) },
  );
const findUnique = vi.fn();

beforeEach(() => {
  vi.stubEnv("VOICE_SERVICE_SECRET", SECRET);
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  const { db } = makeAssistantDb({
    connections: [
      connectionRow("api_key", "openai", {
        ciphertext: aiKeyCipher.encrypt("a-key"),
      }),
    ],
  });
  Object.assign(stored.prisma, db, { voiceConversation: { findUnique } });
  findUnique.mockResolvedValue({ project: { organizationId: "org_1" } });
});

afterEach(() => {
  findUnique.mockReset();
  vi.unstubAllEnvs();
});

describe("GET /api/internal/voice/conversations/[id]/sign-in", () => {
  it("gives the voice agent the sign-in, and no cache a copy", async () => {
    const response = await ask();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({
      ai: { kind: "api_key", provider: "openai", apiKey: "a-key" },
    });
  });

  it("refuses anyone else before it reads a thing", async () => {
    const response = await ask("a-guess");
    expect(response.status).toBe(401);
    expect(await response.text()).not.toContain("a-key");
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("answers 404 to an unknown conversation", async () => {
    findUnique.mockResolvedValue(null);
    expect((await ask()).status).toBe(404);
  });
});
