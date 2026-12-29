import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { completeOnboarding } from "./complete-onboarding";

type Db = NonNullable<Parameters<typeof completeOnboarding>[1]>;

function fakeDb(manages: boolean) {
  return {
    member: {
      findFirst: vi.fn().mockResolvedValue(manages ? { id: "m" } : null),
    },
    user: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
  };
}

describe("completeOnboarding", () => {
  it.each([true, false])(
    "asks for the assistant's set-up only of whoever may do it: %s",
    async (manages) => {
      const db = fakeDb(manages);
      const input = { userId: "user_1", organizationId: "org_1" };
      await completeOnboarding(input, db as unknown as Db);
      expect(db.member.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: "user_1",
            role: { in: ["owner", "admin"] },
            organizationId: "org_1",
          },
        }),
      );
      expect(db.user.updateMany).toHaveBeenCalledExactlyOnceWith({
        // Who was let in before is never asked.
        where: { id: "user_1", onboardingCompleted: false },
        data: { onboardingCompleted: true, needsAssistantSetup: manages },
      });
    },
  );

  it("looks at every Organization of a User who joined none", async () => {
    const db = fakeDb(true);
    const input = { userId: "user_1", organizationId: null };
    await completeOnboarding(input, db as unknown as Db);
    expect(db.member.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user_1", role: { in: ["owner", "admin"] } },
      }),
    );
  });
});
