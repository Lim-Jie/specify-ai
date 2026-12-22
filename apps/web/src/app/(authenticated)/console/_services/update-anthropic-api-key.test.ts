import { anthropicKeyCipher } from "@/app/_domains/voice/_services/anthropic-key-crypto";
import {
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { updateAnthropicApiKey } from "./update-anthropic-api-key";

type Db = NonNullable<Parameters<typeof updateAnthropicApiKey>[1]>;

const KEY = "sk-ant-api03-a-key-nobody-may-read-WXYZ";
const input = { organizationId: "org_1", apiKey: KEY, userId: "user_1" };

function fakeDb(member: { id: string } | null) {
  const upsert =
    vi.fn<
      (args: { update: { ciphertext: string; lastFour: string } }) => void
    >();
  return {
    upsert,
    db: {
      member: { findFirst: vi.fn().mockResolvedValue(member) },
      anthropicApiKey: { upsert },
    } as unknown as Db,
  };
}

describe("updateAnthropicApiKey", () => {
  beforeEach(() => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses a caller who is not an owner or an admin", async () => {
    const { upsert, db } = fakeDb(null);

    await expect(updateAnthropicApiKey(input, db)).rejects.toThrow(
      ForbiddenError,
    );
    expect(db.member.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: "org_1",
          userId: "user_1",
          role: { in: ["owner", "admin"] },
        },
      }),
    );
    expect(upsert).not.toHaveBeenCalled();
  });

  it("stores the key encrypted, with its last four", async () => {
    const { upsert, db } = fakeDb({ id: "member_1" });

    expect(await updateAnthropicApiKey(input, db)).toEqual({
      organizationId: "org_1",
    });

    const stored = upsert.mock.calls[0]?.[0].update;
    expect(JSON.stringify(upsert.mock.calls)).not.toContain("nobody-may-read");
    expect(stored?.lastFour).toBe("WXYZ");
    expect(anthropicKeyCipher.decrypt(stored?.ciphertext ?? "")).toBe(KEY);
  });

  it("refuses without an encryption key", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");
    const { upsert, db } = fakeDb({ id: "member_1" });

    await expect(updateAnthropicApiKey(input, db)).rejects.toThrow(
      PreconditionFailedError,
    );
    expect(upsert).not.toHaveBeenCalled();
  });
});
