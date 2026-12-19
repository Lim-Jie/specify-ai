import { claudeTokenCipher } from "@/app/_domains/voice/_services/claude-token-crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { getVoiceSettings } from "./get-voice-settings";

type Db = NonNullable<Parameters<typeof getVoiceSettings>[0]>;

const TOKEN = "sk-ant-oat01-a-token-nobody-may-read-WXYZ";
const fakeDb = (row: unknown) =>
  ({
    voiceSettings: { findUnique: vi.fn().mockResolvedValue(row) },
  }) as unknown as Db;
const storedRow = () => ({
  id: "instance",
  claudeTokenCiphertext: claudeTokenCipher.encrypt(TOKEN),
  claudeTokenLastFour: "WXYZ",
  claudeTokenSetAt: new Date("2026-03-03T10:00:00.000Z"),
  model: "claude-sonnet-5-5",
  effort: "medium",
  dailyTurnLimit: null,
  planUsage: null,
  planUsageAt: null,
});

describe("getVoiceSettings", () => {
  beforeEach(() => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("gives the last four of the token and nothing more of it", async () => {
    const row = storedRow();
    const settings = await getVoiceSettings(fakeDb(row));

    expect(settings.token).toEqual({
      lastFour: "WXYZ",
      setAt: row.claudeTokenSetAt,
      isReadable: true,
    });
    const sent = JSON.stringify(settings);
    expect(sent).not.toContain("nobody-may-read");
    expect(sent).not.toContain(row.claudeTokenCiphertext);
  });

  it("says when the encryption key no longer matches", async () => {
    const row = storedRow();
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "cd".repeat(32));
    expect((await getVoiceSettings(fakeDb(row))).token?.isReadable).toBe(false);
  });

  it("starts from the defaults", async () => {
    expect(await getVoiceSettings(fakeDb(null))).toMatchObject({
      token: null,
      model: "claude-opus-5-5",
      effort: "low",
      dailyTurnLimit: 300,
      planUsage: null,
    });
  });
});
