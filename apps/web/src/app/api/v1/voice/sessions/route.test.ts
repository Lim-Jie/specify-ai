import { roomNameFor } from "@workspace/voice-protocol";
import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  blockRateLimit,
  PROJECT_ID,
  projectRow,
  resetWidgetApiDoubles,
  REVIEWER_ID,
  REVIEWER_NAME,
  widgetApiPrisma,
  widgetRequest,
} from "../../feedback/_helpers/widget-api-test-doubles";

const livekit = vi.hoisted(() => ({
  listRooms: vi.fn(),
  deleteRoom: vi.fn(),
}));
const voiceDb = vi.hoisted(() => ({
  voiceConversation: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  voiceSettings: { findUnique: vi.fn() },
  voiceUsage: { count: vi.fn() },
  usageSettings: { findUnique: vi.fn() },
  anthropicApiKey: { findUnique: vi.fn() },
  organization: { findUnique: vi.fn() },
}));

vi.mock("@workspace/db", async () => {
  const { widgetApiPrisma } =
    await import("../../feedback/_helpers/widget-api-test-doubles");
  return { prisma: { ...widgetApiPrisma, ...voiceDb } };
});
vi.mock("@/server/livekit/livekit-clients", () => ({
  createLivekitRoomClient: () => livekit,
  createLivekitDispatchClient: () => livekit,
}));

const { GET: LIST, POST } = await import("./route");
const { GET: READ } = await import("./[id]/route");
const { POST: END } = await import("./[id]/end/route");
const { GET: CONFIG } = await import("../config/route");
const { GET: MODELS } = await import("../models/route");

const BASE = "https://app.test/api/v1/voice";
type Init = Parameters<typeof widgetRequest>[1];

const start = (
  init: Init = {},
  body: unknown = { pageUrl: "https://a.test" },
) =>
  POST(
    widgetRequest(`${BASE}/sessions`, {
      method: "POST",
      body: JSON.stringify(body),
      ...init,
    }),
  );
const end = (init: Init = {}) =>
  END(
    widgetRequest(`${BASE}/sessions/conversation_1/end`, {
      method: "POST",
      ...init,
    }),
    { params: Promise.resolve({ id: "conversation_1" }) },
  );
const list = (init: Init = {}) => LIST(widgetRequest(`${BASE}/sessions`, init));
const read = (init: Init = {}) =>
  READ(widgetRequest(`${BASE}/sessions/conversation_1`, init), {
    params: Promise.resolve({ id: "conversation_1" }),
  });
const config = (init: Init = {}) =>
  CONFIG(widgetRequest(`${BASE}/config`, init));

const models = (init: Init = {}) =>
  MODELS(widgetRequest(`${BASE}/models`, init));

beforeEach(() => {
  resetWidgetApiDoubles();
  vi.stubEnv("LIVEKIT_URL", "ws://livekit:7880");
  vi.stubEnv("LIVEKIT_API_KEY", "key");
  vi.stubEnv("LIVEKIT_API_SECRET", "a-secret-of-at-least-32-characters");
  vi.stubEnv("VOICE_SERVICE_SECRET", "service-secret");
  widgetApiPrisma.project.findFirst.mockResolvedValue(
    projectRow({ widgetConfig: { enabled: true, voiceEnabled: true } }),
  );
  voiceDb.voiceConversation.findFirst.mockResolvedValue(null);
  voiceDb.voiceConversation.findMany.mockResolvedValue([]);
  voiceDb.voiceConversation.create.mockResolvedValue({ id: "conversation_1" });
  voiceDb.voiceSettings.findUnique.mockResolvedValue(null);
  voiceDb.voiceUsage.count.mockResolvedValue(0);
  voiceDb.usageSettings.findUnique.mockResolvedValue(null);
  voiceDb.anthropicApiKey.findUnique.mockResolvedValue(null);
  voiceDb.organization.findUnique.mockResolvedValue(null);
  livekit.deleteRoom.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe.each([
  ["GET config", config],
  ["GET models", models],
  ["GET sessions", list],
  ["POST sessions", start],
  ["GET sessions/[id]", read],
  ["POST sessions/[id]/end", end],
])("the gates of %s", (_, call) => {
  it("refuses an unknown Project", async () => {
    widgetApiPrisma.project.findFirst.mockResolvedValue(null);
    expect((await call()).status).toBe(401);
  });

  it("refuses another site's origin", async () => {
    expect((await call({ origin: "https://evil.test" })).status).toBe(403);
  });

  it("refuses an unknown Reviewer token", async () => {
    widgetApiPrisma.reviewer.findFirst.mockResolvedValue(null);
    expect((await call()).status).toBe(403);
  });

  it("refuses past the rate limit", async () => {
    blockRateLimit();
    expect((await call()).status).toBe(429);
  });
});

describe("GET config", () => {
  it("offers the assistant, with the Reviewer's name", async () => {
    expect(await (await config()).json()).toEqual({
      enabled: true,
      reviewerName: REVIEWER_NAME,
    });
  });

  it("offers nothing on an instance without a voice server", async () => {
    vi.stubEnv("LIVEKIT_URL", "");
    expect(await (await config()).json()).toMatchObject({ enabled: false });
  });
});

describe("GET models", () => {
  const OPUS = { id: "claude-opus-5-5", name: "Opus 5.5" };
  const HAIKU = { id: "claude-haiku-5-5", name: "Haiku 5.5" };

  it("offers what Claude lists, and says nothing of the sign-in", async () => {
    voiceDb.voiceSettings.findUnique.mockResolvedValue({
      model: OPUS.id,
      agentModels: { subscription: [], server: [OPUS, HAIKU] },
    });
    expect(await (await models()).json()).toEqual({
      status: "ready",
      models: [OPUS, HAIKU],
      defaultModel: OPUS.id,
    });
  });

  it.each([
    ["the assistant is off", { enabled: true, voiceEnabled: false }, "key"],
    ["there is no voice server", { enabled: true, voiceEnabled: true }, ""],
  ])("offers nothing while %s", async (_case, widgetConfig, livekitKey) => {
    vi.stubEnv("LIVEKIT_API_KEY", livekitKey);
    widgetApiPrisma.project.findFirst.mockResolvedValue(
      projectRow({ widgetConfig }),
    );
    expect((await models()).status).toBe(403);
    expect(voiceDb.voiceSettings.findUnique).not.toHaveBeenCalled();
  });
});

describe("POST sessions", () => {
  it("answers 201 with the session", async () => {
    const response = await start();
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      conversationId: "conversation_1",
      serverUrl: "ws://livekit:7880",
    });
    expect(voiceDb.voiceConversation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          projectId: PROJECT_ID,
          reviewerId: REVIEWER_ID,
          startPageUrl: "https://a.test",
        },
      }),
    );
  });

  it.each([
    {},
    { pageUrl: 3 },
    { pageUrl: "https://a.test", model: "opus; drop" },
    null,
  ])("answers 422 to %j", async (body) => {
    expect((await start({}, body)).status).toBe(422);
  });

  it("answers 404 to a conversation that is not the Reviewer's", async () => {
    const response = await start(
      {},
      { pageUrl: "https://a.test", conversationId: crypto.randomUUID() },
    );
    expect(response.status).toBe(404);
  });

  it("names the refusal", async () => {
    vi.stubEnv("VOICE_SERVICE_SECRET", "");
    const notConfigured = await start();
    expect(notConfigured.status).toBe(503);
    expect(await notConfigured.json()).toMatchObject({
      code: "VOICE_NOT_CONFIGURED",
    });

    widgetApiPrisma.project.findFirst.mockResolvedValue(
      projectRow({ widgetConfig: { enabled: true, voiceEnabled: false } }),
    );
    const disabled = await start();
    expect(disabled.status).toBe(403);
    expect(await disabled.json()).toMatchObject({ code: "VOICE_DISABLED" });
  });

  it("answers 503 without details when LiveKit is down", async () => {
    voiceDb.voiceConversation.create.mockRejectedValue(
      new Error("connect ECONNREFUSED 10.0.0.4"),
    );
    const response = await start();
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("ECONNREFUSED");
  });
});

describe("GET sessions", () => {
  it("lists the Reviewer's own, named by their first words", async () => {
    voiceDb.voiceConversation.findMany.mockResolvedValue([
      {
        id: "conversation_1",
        lastActivityAt: new Date("2026-03-03T10:00:00.000Z"),
        messages: [{ text: "Make the button green" }],
      },
    ]);
    expect(await (await list()).json()).toEqual({
      conversations: [
        {
          id: "conversation_1",
          title: "Make the button green",
          lastActivityAt: "2026-03-03T10:00:00.000Z",
        },
      ],
    });
    expect(voiceDb.voiceConversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          projectId: PROJECT_ID,
          reviewerId: REVIEWER_ID,
        }),
      }),
    );
  });
});

describe("GET sessions/[id]", () => {
  it("reads it back from the oldest words on", async () => {
    const at = new Date("2026-03-03T10:00:00.000Z");
    voiceDb.voiceConversation.findFirst.mockResolvedValue({
      messages: [
        { id: "m2", role: "assistant", text: "Sure.", at },
        { id: "m1", role: "user", text: "Make it green", at },
      ],
    });
    const { messages } = await (await read()).json();
    expect(messages).toEqual([
      { id: "m1", role: "user", text: "Make it green", at: at.toISOString() },
      { id: "m2", role: "assistant", text: "Sure.", at: at.toISOString() },
    ]);
  });

  it("answers 404 to another Reviewer's conversation", async () => {
    expect((await read()).status).toBe(404);
    expect(voiceDb.voiceConversation.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "conversation_1",
          projectId: PROJECT_ID,
          reviewerId: REVIEWER_ID,
        },
      }),
    );
  });
});

describe("POST sessions/[id]/end", () => {
  it("ends the conversation and closes its room", async () => {
    voiceDb.voiceConversation.findFirst.mockResolvedValue({ status: "active" });
    expect((await end()).status).toBe(204);
    expect(voiceDb.voiceConversation.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ endedReason: "user" }),
      }),
    );
    expect(livekit.deleteRoom).toHaveBeenCalledWith(
      roomNameFor("conversation_1"),
    );
  });

  it("answers 404 to another Reviewer's conversation, and closes nothing", async () => {
    expect((await end()).status).toBe(404);
    expect(livekit.deleteRoom).not.toHaveBeenCalled();
  });
});

describe("the size of POST sessions", () => {
  it.each(oversizedBodies(64 * 1024))(
    "refuses a body above 64 KiB that %s",
    async (_case, oversized) => {
      expect((await start(oversized())).status).toBe(413);
      expect(voiceDb.voiceConversation.create).not.toHaveBeenCalled();
    },
  );
});
