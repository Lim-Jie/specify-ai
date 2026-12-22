import { anthropicKeyCipher } from "@/app/_domains/voice/_services/anthropic-key-crypto";
import { ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { getAnthropicApiKey } from "./get-anthropic-api-key";

type Db = NonNullable<Parameters<typeof getAnthropicApiKey>[1]>;

const KEY = "sk-ant-api03-a-key-nobody-may-read-WXYZ";
const input = { organizationId: "org_1", userId: "user_1" };
const savedAt = new Date("2026-12-22T10:00:00.000Z");

function fakeDb(member: { role: string } | null, key: object | null) {
  return {
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    anthropicApiKey: { findUnique: vi.fn().mockResolvedValue(key) },
  } as unknown as Db;
}
const storedKey = () => ({
  ciphertext: anthropicKeyCipher.encrypt(KEY),
  lastFour: "WXYZ",
  updatedAt: savedAt,
});

describe("getAnthropicApiKey", () => {
  beforeEach(() => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses somebody outside the Organization", async () => {
    await expect(
      getAnthropicApiKey(input, fakeDb(null, storedKey())),
    ).rejects.toThrow(ForbiddenError);
  });

  it("gives the last four of the key and nothing more of it", async () => {
    const key = storedKey();
    const result = await getAnthropicApiKey(
      input,
      fakeDb({ role: "owner" }, key),
    );

    expect(result).toEqual({
      key: { lastFour: "WXYZ", savedAt, isReadable: true },
      canUpdate: true,
      canStore: true,
    });
    const sent = JSON.stringify(result);
    expect(sent).not.toContain("nobody-may-read");
    expect(sent).not.toContain(key.ciphertext);
  });

  it("lets a member see it but not change it", async () => {
    const result = await getAnthropicApiKey(
      input,
      fakeDb({ role: "member" }, null),
    );
    expect(result).toMatchObject({ key: null, canUpdate: false });
  });

  it("says when the encryption key no longer matches", async () => {
    const key = storedKey();
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "cd".repeat(32));
    const result = await getAnthropicApiKey(
      input,
      fakeDb({ role: "admin" }, key),
    );
    expect(result.key?.isReadable).toBe(false);
  });
});
