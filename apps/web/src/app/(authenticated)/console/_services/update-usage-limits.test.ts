import { ForbiddenError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { updateUsageLimits } from "./update-usage-limits";

type FakeDb = NonNullable<Parameters<typeof updateUsageLimits>[1]>;

const input = {
  organizationId: "org_1",
  costUsd: 50,
  inputTokens: null,
  outputTokens: 2_000_000,
  userId: "user_1",
};

function fakeDb(member: { id: string } | null) {
  return {
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    usageSettings: { upsert: vi.fn().mockResolvedValue({}) },
  } as unknown as FakeDb;
}

describe("updateUsageLimits", () => {
  it("refuses a caller who is not an owner or an admin", async () => {
    const db = fakeDb(null);

    await expect(updateUsageLimits(input, db)).rejects.toThrow(ForbiddenError);
    expect(db.member.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: "org_1",
          userId: "user_1",
          role: { in: ["owner", "admin"] },
        },
      }),
    );
    expect(db.usageSettings.upsert).not.toHaveBeenCalled();
  });

  it("stores every limit, an empty one as none, and keeps the billing month", async () => {
    const db = fakeDb({ id: "member_1" });

    await updateUsageLimits(input, db);

    const limits = {
      costLimitUsd: 50,
      inputTokenLimit: null,
      outputTokenLimit: 2_000_000,
    };
    expect(db.usageSettings.upsert).toHaveBeenCalledWith({
      where: { organizationId: "org_1" },
      create: { organizationId: "org_1", ...limits },
      update: limits,
    });
  });
});
