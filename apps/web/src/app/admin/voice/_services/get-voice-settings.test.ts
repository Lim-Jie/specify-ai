import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { getVoiceSettings } from "./get-voice-settings";

type Db = NonNullable<Parameters<typeof getVoiceSettings>[0]>;

const fakeDb = (row: unknown) =>
  ({
    voiceSettings: { findUnique: vi.fn().mockResolvedValue(row) },
  }) as unknown as Db;

describe("getVoiceSettings", () => {
  it("gives the stored settings", async () => {
    const row = {
      id: "instance",
      model: "claude-sonnet-5-5",
      effort: "medium",
      dailyTurnLimit: null,
      planUsage: null,
      planUsageAt: null,
    };
    expect(await getVoiceSettings(fakeDb(row))).toMatchObject({
      model: "claude-sonnet-5-5",
      effort: "medium",
      dailyTurnLimit: null,
    });
  });

  it("starts from the defaults", async () => {
    expect(await getVoiceSettings(fakeDb(null))).toMatchObject({
      model: "claude-opus-5-5",
      effort: "low",
      dailyTurnLimit: 300,
      planUsage: null,
    });
  });
});
