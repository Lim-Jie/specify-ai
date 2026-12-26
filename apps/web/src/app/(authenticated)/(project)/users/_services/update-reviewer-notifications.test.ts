import type { prisma } from "@workspace/db";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateReviewerNotifications } from "./update-reviewer-notifications";

type Row = {
  email: string | null;
  emailConfirmedAt: Date | null;
  emailUnsubscribedAt: Date | null;
  isDeveloper: boolean;
};

function fakeDb(row: Row, role: string | null = "admin") {
  const db = {
    reviewer: {
      findUnique: vi.fn(async () => ({
        email: row.email,
        project: { organizationId: "org_1" },
      })),
      update: vi.fn(async ({ data }: { data: Partial<Row> }) =>
        Object.assign(row, data),
      ),
    },
    member: {
      findFirst: vi.fn(
        async ({ where }: { where: { role: { in: string[] } } }) =>
          role && where.role.in.includes(role) ? { id: "member_1" } : null,
      ),
    },
  };
  return { db, client: db as unknown as typeof prisma };
}

const updateEmail = vi.fn(async () => ({
  emailState: "pending" as const,
  confirmationSent: true,
}));

function row(overrides: Partial<Row> = {}): Row {
  return {
    email: null,
    emailConfirmedAt: null,
    emailUnsubscribedAt: null,
    isDeveloper: false,
    ...overrides,
  };
}

const input = {
  reviewerId: "reviewer_1",
  email: "",
  isDeveloper: false,
  resendConfirmation: false,
  userId: "user_1",
  ip: "1.2.3.4",
};

beforeEach(() => vi.clearAllMocks());

describe("updateReviewerNotifications", () => {
  it("sets the developer setting, which stops the emails", async () => {
    const stored = row({
      email: "a@example.test",
      emailConfirmedAt: new Date(),
    });
    const { client } = fakeDb(stored);

    await expect(
      updateReviewerNotifications(
        { ...input, email: "a@example.test", isDeveloper: true },
        client,
        { updateEmail },
      ),
    ).resolves.toMatchObject({ isDeveloper: true, confirmationSent: false });
    expect(stored.isDeveloper).toBe(true);
    // The address did not change, so nothing is sent.
    expect(updateEmail).not.toHaveBeenCalled();
  });

  it("hands a new address to the confirmation, lowercased", async () => {
    const { client } = fakeDb(row());

    await expect(
      updateReviewerNotifications(
        { ...input, email: "New@Example.test" },
        client,
        { updateEmail },
      ),
    ).resolves.toMatchObject({ confirmationSent: true });
    expect(updateEmail).toHaveBeenCalledWith(
      { reviewerId: "reviewer_1", email: "new@example.test", ip: "1.2.3.4" },
      client,
    );
  });

  it("clears the address with an empty field", async () => {
    const { client } = fakeDb(row({ email: "a@example.test" }));

    await updateReviewerNotifications({ ...input, email: "" }, client, {
      updateEmail,
    });
    expect(updateEmail).toHaveBeenCalledWith(
      expect.objectContaining({ email: null }),
      client,
    );
  });

  it("resends the confirmation only when asked", async () => {
    const { client } = fakeDb(row({ email: "a@example.test" }));

    await updateReviewerNotifications(
      { ...input, email: "a@example.test", resendConfirmation: true },
      client,
      { updateEmail },
    );
    expect(updateEmail).toHaveBeenCalledTimes(1);
  });

  it("refuses a Member who is not an owner or admin", async () => {
    const { db, client } = fakeDb(row(), "member");

    await expect(
      updateReviewerNotifications(
        { ...input, email: "a@example.test" },
        client,
        { updateEmail },
      ),
    ).rejects.toThrow("Access denied.");
    expect(updateEmail).not.toHaveBeenCalled();
    expect(db.reviewer.update).not.toHaveBeenCalled();
  });
});
