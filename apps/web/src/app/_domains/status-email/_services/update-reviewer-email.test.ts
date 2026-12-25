import type { Mailer } from "@/lib/mailer/types";
import type { prisma } from "@workspace/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { updateReviewerEmail } from "./update-reviewer-email";

type Row = {
  projectId: string;
  email: string | null;
  emailConfirmedAt: Date | null;
  emailUnsubscribedAt: Date | null;
};

function fakeDb(row: Row | null) {
  const update = vi.fn(async ({ data }: { data: Partial<Row> }) => {
    if (row) Object.assign(row, data);
    return row;
  });
  const db = { reviewer: { findUnique: vi.fn(async () => row), update } };
  return { update, client: db as unknown as typeof prisma };
}

function fakeMailer() {
  const send = vi.fn(async () => ({ success: true, message: "sent" }));
  return { send, mail: { emails: { send } } as Mailer };
}

const allow = vi.fn(async () => ({ allowed: true }));

function row(overrides: Partial<Row> = {}): Row {
  return {
    projectId: "project_1",
    email: null,
    emailConfirmedAt: null,
    emailUnsubscribedAt: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("BETTER_AUTH_SECRET", "test-secret");
  vi.stubEnv("BASE_URL", "https://app.specify.test");
});
afterEach(() => vi.unstubAllEnvs());

describe("updateReviewerEmail", () => {
  it("stores a new address unconfirmed and sends only a confirmation", async () => {
    const stored = row({
      email: "old@example.test",
      emailConfirmedAt: new Date(),
      emailUnsubscribedAt: new Date(),
    });
    const { client } = fakeDb(stored);
    const { send, mail } = fakeMailer();

    await expect(
      updateReviewerEmail(
        {
          reviewerId: "reviewer_1",
          email: " New@Example.test ",
          ip: "1.2.3.4",
        },
        client,
        mail,
        allow,
      ),
    ).resolves.toEqual({ emailState: "pending", confirmationSent: true });

    expect(stored).toMatchObject({
      email: "new@example.test",
      emailConfirmedAt: null,
      emailUnsubscribedAt: null,
    });
    expect(send).toHaveBeenCalledTimes(1);
    const [message] = send.mock.calls[0] as unknown as [
      { to: string; subject: string; body: string },
    ];
    expect(message.to).toBe("new@example.test");
    expect(message.subject).toBe("Confirm your email address");
    expect(message.body).toContain(
      "https://app.specify.test/email/confirm?token=",
    );
  });

  it("limits confirmations per address, Project and IP, and writes nothing when refused", async () => {
    const stored = row();
    const { update, client } = fakeDb(stored);
    const { send, mail } = fakeMailer();
    const refuseIp = vi.fn(async (_key: string, action: string) => ({
      allowed: action !== "status-email-ip",
    }));

    await expect(
      updateReviewerEmail(
        { reviewerId: "reviewer_1", email: "a@example.test", ip: "1.2.3.4" },
        client,
        mail,
        refuseIp,
      ),
    ).rejects.toThrow("Too many confirmation emails");

    expect(refuseIp.mock.calls.map(([, action]) => action)).toEqual([
      "status-email-address",
      "status-email-project",
      "status-email-ip",
    ]);
    // The address is keyed by a hash, never by itself.
    expect(refuseIp.mock.calls[0]?.[0]).not.toContain("example");
    expect(update).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("sends nothing for the address already confirmed", async () => {
    const { client } = fakeDb(
      row({ email: "a@example.test", emailConfirmedAt: new Date() }),
    );
    const { send, mail } = fakeMailer();

    await expect(
      updateReviewerEmail(
        { reviewerId: "reviewer_1", email: "a@example.test", ip: null },
        client,
        mail,
        allow,
      ),
    ).resolves.toEqual({ emailState: "confirmed", confirmationSent: false });
    expect(send).not.toHaveBeenCalled();
  });

  it("clears the address", async () => {
    const stored = row({
      email: "a@example.test",
      emailConfirmedAt: new Date(),
    });
    const { client } = fakeDb(stored);
    const { send, mail } = fakeMailer();

    await updateReviewerEmail(
      { reviewerId: "reviewer_1", email: null, ip: null },
      client,
      mail,
      allow,
    );

    expect(stored).toMatchObject({ email: null, emailConfirmedAt: null });
    expect(send).not.toHaveBeenCalled();
  });

  it("refuses an unknown Reviewer", async () => {
    const { client } = fakeDb(null);
    const { mail } = fakeMailer();

    await expect(
      updateReviewerEmail(
        { reviewerId: "missing", email: "a@example.test", ip: null },
        client,
        mail,
        allow,
      ),
    ).rejects.toThrow("User not found.");
  });
});
