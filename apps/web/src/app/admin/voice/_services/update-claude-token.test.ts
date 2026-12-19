import { claudeTokenCipher } from "@/app/_domains/voice/_services/claude-token-crypto";
import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { updateClaudeToken } from "./update-claude-token";

type Db = NonNullable<Parameters<typeof updateClaudeToken>[1]>;

const TOKEN = "sk-ant-oat01-a-token-nobody-may-read-WXYZ";

function fakeDb() {
  const upsert =
    vi.fn<(args: { update: { claudeTokenCiphertext: string } }) => void>();
  return { upsert, db: { voiceSettings: { upsert } } as unknown as Db };
}

describe("updateClaudeToken", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("stores the token encrypted, with its last four", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
    const { upsert, db } = fakeDb();

    expect(await updateClaudeToken({ token: TOKEN }, db)).toBeUndefined();

    const stored = upsert.mock.calls[0]?.[0].update;
    expect(JSON.stringify(stored)).not.toContain("nobody-may-read");
    expect(stored).toMatchObject({
      claudeTokenLastFour: "WXYZ",
      planUsageAt: null,
    });
    expect(claudeTokenCipher.decrypt(stored?.claudeTokenCiphertext ?? "")).toBe(
      TOKEN,
    );
  });

  it("refuses without an encryption key", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");
    const { upsert, db } = fakeDb();
    await expect(updateClaudeToken({ token: TOKEN }, db)).rejects.toThrow(
      PreconditionFailedError,
    );
    expect(upsert).not.toHaveBeenCalled();
  });
});
