import { NotFoundError } from "@/server/errors/domain-errors";
import {
  AGENT_NAME,
  MODEL_ATTRIBUTE,
  roomNameFor,
  userIdentityFor,
} from "@workspace/voice-protocol";
import { TokenVerifier } from "livekit-server-sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const livekit = vi.hoisted(() => ({
  listRooms: vi.fn(),
  listParticipants: vi.fn(),
  listDispatch: vi.fn(),
  createDispatch: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/livekit/livekit-clients", () => ({
  createLivekitRoomClient: () => livekit,
  createLivekitDispatchClient: () => livekit,
}));

import { openVoiceSession } from "./open-voice-session";

type Db = NonNullable<Parameters<typeof openVoiceSession>[1]>;

const NOW = new Date("2026-03-03T10:00:00.000Z");
const AGENT = { identity: "agent-1", kind: 4 };
const USER = { identity: userIdentityFor("conversation_1"), kind: 0 };

const input = {
  projectId: "project_1",
  organizationId: "org_1",
  widgetConfig: { enabled: true, voiceEnabled: true },
  reviewerId: "reviewer_1",
  reviewerName: "Dana",
  pageUrl: "https://client.test/cart",
};

const findFirst = vi.fn();
const create = vi.fn();
const update = vi.fn();
const count = vi.fn();
const findSettings = vi.fn();
const findUsageSettings = vi.fn();
const aggregate = vi.fn();

const client = {
  voiceConversation: { findFirst, create, update },
  voiceUsage: { count, aggregate },
  voiceSettings: { findUnique: findSettings },
  usageSettings: { findUnique: findUsageSettings },
  anthropicApiKey: { findUnique: vi.fn().mockResolvedValue(null) },
  organization: { findUnique: vi.fn().mockResolvedValue(null) },
  $executeRaw: vi.fn(),
  $transaction: (run: (tx: unknown) => unknown) => run(client),
};
const db = client as unknown as Db;

/** An open room with these participants and no dispatch under way. */
function openRoom(...participants: { identity: string; kind: number }[]) {
  livekit.listRooms.mockResolvedValue([{}]);
  livekit.listParticipants.mockResolvedValue(participants);
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubEnv("LIVEKIT_URL", "ws://livekit:7880");
  vi.stubEnv("LIVEKIT_PUBLIC_URL", "wss://voice.example.com");
  vi.stubEnv("LIVEKIT_API_KEY", "key");
  vi.stubEnv("LIVEKIT_API_SECRET", "a-secret-of-at-least-32-characters");
  vi.stubEnv("VOICE_SERVICE_SECRET", "service-secret");
  findFirst.mockResolvedValue(null);
  create.mockResolvedValue({ id: "conversation_new" });
  count.mockResolvedValue(0);
  findSettings.mockResolvedValue(null);
  findUsageSettings.mockResolvedValue(null);
  livekit.listRooms.mockResolvedValue([]);
  livekit.listDispatch.mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("openVoiceSession refusals", () => {
  it.each([{ enabled: true, voiceEnabled: false }, null])(
    "refuses a Project whose assistant is off: %j",
    async (widgetConfig) => {
      const { refusal } = await openVoiceSession(
        { ...input, widgetConfig },
        db,
      );
      expect(refusal?.code).toBe("VOICE_DISABLED");
    },
  );

  it.each([
    "LIVEKIT_URL",
    "LIVEKIT_API_KEY",
    "LIVEKIT_API_SECRET",
    "VOICE_SERVICE_SECRET",
  ])("refuses while %s is empty", async (name) => {
    vi.stubEnv(name, "");
    const { refusal } = await openVoiceSession(input, db);
    expect(refusal?.code).toBe("VOICE_NOT_CONFIGURED");
  });

  it("refuses once the default daily limit is used up", async () => {
    count.mockResolvedValue(300);
    const { refusal } = await openVoiceSession(input, db);
    expect(refusal?.code).toBe("DAILY_LIMIT_REACHED");
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses while the plan's limit is reached", async () => {
    // Only a local instance runs on the subscription.
    vi.stubEnv("BASE_URL", "http://localhost:3100");
    findSettings.mockResolvedValue({
      dailyTurnLimit: null,
      planUsage: {
        status: "rejected",
        windows: [
          {
            name: "five_hour",
            utilization: 1,
            resetsAt: "2026-03-03T12:00:00.000Z",
          },
        ],
      },
    });
    const { refusal } = await openVoiceSession(input, db);
    expect(refusal?.code).toBe("SUBSCRIPTION_LIMIT_REACHED");
  });

  it("refuses once the Organization's monthly limit is used up", async () => {
    findUsageSettings.mockResolvedValue({
      billingStartsAt: null,
      costLimitUsd: null,
      inputTokenLimit: null,
      outputTokenLimit: BigInt(1000),
    });
    aggregate.mockResolvedValue({ _sum: { outputTokens: 1000 } });
    const { refusal } = await openVoiceSession(input, db);
    expect(refusal?.code).toBe("MONTHLY_LIMIT_REACHED");
    expect(findUsageSettings).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: "org_1" } }),
    );
    expect(create).not.toHaveBeenCalled();
  });
});

describe("openVoiceSession conversations", () => {
  it("starts one, with a key to its room only", async () => {
    const { session } = await openVoiceSession(input, db);

    expect(session).toMatchObject({
      conversationId: "conversation_new",
      serverUrl: "wss://voice.example.com",
    });
    const claims = await new TokenVerifier(
      "key",
      "a-secret-of-at-least-32-characters",
    ).verify(session?.token ?? "");
    expect(claims.sub).toBe(userIdentityFor("conversation_new"));
    expect(claims.video).toEqual({
      roomJoin: true,
      room: roomNameFor("conversation_new"),
      canSubscribe: true,
      canPublish: true,
      canPublishSources: ["microphone"],
      canPublishData: true,
      canUpdateOwnMetadata: true,
    });
    expect(claims.roomConfig?.agents).toEqual([
      expect.objectContaining({
        agentName: AGENT_NAME,
        metadata: JSON.stringify({ conversationId: "conversation_new" }),
      }),
    ]);
  });

  it.each([
    ["the Reviewer's choice", "claude-haiku-5-5", "claude-haiku-5-5"],
    ["the dashboard's, without one", undefined, "claude-sonnet-5-5"],
    [
      "the dashboard's, for one that is not offered",
      "claude-fable-5-2",
      "claude-sonnet-5-5",
    ],
  ])("answers with the model of %s", async (_case, model, expected) => {
    const offered = [{ id: "claude-haiku-5-5", name: "Haiku 5.5" }];
    findSettings.mockResolvedValue({
      model: "claude-sonnet-5-5",
      agentModels: { subscription: [], server: offered },
    });
    const { session } = await openVoiceSession({ ...input, model }, db);
    expect(session?.model).toBe(expected);

    const claims = await new TokenVerifier(
      "key",
      "a-secret-of-at-least-32-characters",
    ).verify(session?.token ?? "");
    expect(claims.attributes).toEqual({ [MODEL_ATTRIBUTE]: expected });
  });

  it("starts a new one whatever came before", async () => {
    findFirst.mockResolvedValue({ id: "conversation_1" });
    const { session } = await openVoiceSession(input, db);
    expect(session?.conversationId).toBe("conversation_new");
    expect(findFirst).not.toHaveBeenCalled();
  });

  it("resumes a named one at any age, and only the Reviewer's own", async () => {
    findFirst.mockResolvedValue({ id: "conversation_1" });
    await openVoiceSession({ ...input, conversationId: "conversation_1" }, db);

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          projectId: "project_1",
          reviewerId: "reviewer_1",
          id: "conversation_1",
        },
      }),
    );
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "active", endedAt: null }),
      }),
    );
  });

  it("does not start one for an id that is not the Reviewer's", async () => {
    await expect(
      openVoiceSession({ ...input, conversationId: "someone-else" }, db),
    ).rejects.toThrow(NotFoundError);
    expect(create).not.toHaveBeenCalled();
  });
});

describe("openVoiceSession agents", () => {
  const resume = () =>
    openVoiceSession({ ...input, conversationId: "conversation_1" }, db);

  beforeEach(() => {
    findFirst.mockResolvedValue({ id: "conversation_1" });
  });

  it("leaves a closed room to the token's own dispatch", async () => {
    await resume();
    expect(livekit.createDispatch).not.toHaveBeenCalled();
  });

  it("calls an agent back into an open room that lost its own", async () => {
    openRoom(USER);
    await resume();
    expect(livekit.createDispatch).toHaveBeenCalledExactlyOnceWith(
      roomNameFor("conversation_1"),
      AGENT_NAME,
      { metadata: JSON.stringify({ conversationId: "conversation_1" }) },
    );
  });

  it("calls no second agent", async () => {
    openRoom(USER, AGENT);
    await resume();

    openRoom(USER);
    livekit.listDispatch.mockResolvedValue([
      {
        agentName: AGENT_NAME,
        state: {
          jobs: [],
          createdAt: BigInt(NOW.getTime()) * 1_000_000n,
          deletedAt: 0n,
        },
      },
    ]);
    await resume();

    expect(livekit.createDispatch).not.toHaveBeenCalled();
  });
});
