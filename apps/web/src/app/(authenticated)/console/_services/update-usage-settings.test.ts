import { ForbiddenError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { updateUsageSettings } from "./update-usage-settings";

type FakeDb = NonNullable<Parameters<typeof updateUsageSettings>[1]>;

const settings = {
  billingStartsAt: new Date("2026-12-05T06:30:00Z"),
  usdToMyr: 4.2,
};
const input = { organizationId: "org_1", ...settings, userId: "user_1" };

function fakeDb(member: { id: string } | null) {
  return {
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    usageSettings: { upsert: vi.fn().mockResolvedValue({}) },
  } as unknown as FakeDb;
}

describe("updateUsageSettings", () => {
  it("refuses a caller who is not an owner or an admin", async () => {
    const db = fakeDb(null);

    await expect(updateUsageSettings(input, db)).rejects.toThrow(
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
    expect(db.usageSettings.upsert).not.toHaveBeenCalled();
  });

  it("stores the settings of the Organization, the first time too", async () => {
    const db = fakeDb({ id: "member_1" });

    await updateUsageSettings(input, db);

    expect(db.usageSettings.upsert).toHaveBeenCalledWith({
      where: { organizationId: "org_1" },
      create: { organizationId: "org_1", ...settings },
      update: settings,
    });
  });
});
