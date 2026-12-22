import { ForbiddenError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { deleteAnthropicApiKey } from "./delete-anthropic-api-key";

type Db = NonNullable<Parameters<typeof deleteAnthropicApiKey>[1]>;

const input = { organizationId: "org_1", userId: "user_1" };

function fakeDb(member: { id: string } | null) {
  return {
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    anthropicApiKey: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
  } as unknown as Db;
}

describe("deleteAnthropicApiKey", () => {
  it("refuses a caller who is not an owner or an admin", async () => {
    const db = fakeDb(null);

    await expect(deleteAnthropicApiKey(input, db)).rejects.toThrow(
      ForbiddenError,
    );
    expect(db.anthropicApiKey.deleteMany).not.toHaveBeenCalled();
  });

  it("forgets the key of that Organization only", async () => {
    const db = fakeDb({ id: "member_1" });

    await deleteAnthropicApiKey(input, db);

    expect(db.anthropicApiKey.deleteMany).toHaveBeenCalledWith({
      where: { organizationId: "org_1" },
    });
  });
});
