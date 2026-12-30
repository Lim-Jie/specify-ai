import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { connectionRow } from "../_helpers/assistant-db-test-double";
import { getVoiceAllowance } from "./get-voice-allowance";

type Db = NonNullable<Parameters<typeof getVoiceAllowance>[1]>;

const NOW = new Date("2026-12-22T10:00:00Z");

// The subscription is full until the afternoon.
const FULL_PLAN = {
  status: "rejected",
  windows: [
    {
      name: "five_hour",
      utilization: 1,
      resetsAt: "2026-12-22T14:00:00.000Z",
    },
  ],
};

function fakeDb({
  connections = [] as object[],
  subscriptionRemovedAt = null as Date | null,
} = {}) {
  return {
    voiceSettings: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ dailyTurnLimit: null, planUsage: FULL_PLAN }),
    },
    voiceUsage: { count: vi.fn().mockResolvedValue(0) },
    usageSettings: { findUnique: vi.fn().mockResolvedValue(null) },
    organization: {
      findUnique: vi.fn().mockResolvedValue({
        aiConnectionInUse: null,
        claudeSubscriptionRemovedAt: subscriptionRemovedAt,
        aiConnections: connections,
      }),
    },
  } as unknown as Db;
}

const input = { organizationId: "org_1" };

describe("getVoiceAllowance", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    vi.stubEnv("BASE_URL", "http://localhost:3100");
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("holds back an Organization that runs on the full subscription", async () => {
    expect(await getVoiceAllowance(input, fakeDb())).toMatchObject({
      allowed: false,
      code: "SUBSCRIPTION_LIMIT_REACHED",
    });
  });

  it.each([
    ["api_key", "anthropic"],
    ["api_key", "openai"],
    ["subscription", "openai"],
    ["subscription", "xai"],
  ])(
    "lets an Organization on %s:%s answer meanwhile",
    async (kind, provider) => {
      const db = fakeDb({ connections: [connectionRow(kind, provider)] });
      expect(await getVoiceAllowance(input, db)).toMatchObject({
        allowed: true,
      });
    },
  );

  it("lets an Organization that removed the subscription answer on the server's key", async () => {
    const db = fakeDb({ subscriptionRemovedAt: new Date("2026-12-21") });
    expect(await getVoiceAllowance(input, db)).toMatchObject({
      allowed: true,
    });
  });
});
