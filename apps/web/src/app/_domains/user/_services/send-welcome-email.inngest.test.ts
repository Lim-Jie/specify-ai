import { beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("COMMERCIAL_EMAIL_FROM", "founder@specify.test");

const { findUser, sendEmail } = vi.hoisted(() => ({
  findUser: vi.fn(),
  sendEmail: vi.fn(),
}));

vi.mock("@workspace/db", () => ({
  prisma: { user: { findUnique: findUser } },
}));
vi.mock("@/lib/mailer/client", () => ({
  mailer: { emails: { send: sendEmail } },
}));
vi.mock("@/server/inngest", () => ({
  inngest: { createFunction: (_config: unknown, handler: unknown) => handler },
}));

const { sendWelcomeEmail } = await import("./send-welcome-email.inngest");

const DAY_MS = 24 * 60 * 60 * 1000;

function confirmAddress(daysSinceSignUp: number) {
  findUser.mockResolvedValue({
    email: "Ada@acme.test",
    name: "Ada",
    createdAt: new Date(Date.now() - daysSinceSignUp * DAY_MS),
  });
  return (sendWelcomeEmail as unknown as (context: object) => Promise<unknown>)(
    { event: { data: { userId: "user_1" } } },
  );
}

beforeEach(() => vi.clearAllMocks());

describe("sendWelcomeEmail", () => {
  it("welcomes a User who confirms their address after signing up", async () => {
    await expect(confirmAddress(2)).resolves.toEqual({ userId: "user_1" });

    expect(sendEmail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: "ada@acme.test" }),
    );
  });

  it("does not welcome a User who changes their address later on", async () => {
    await expect(confirmAddress(365)).resolves.toEqual({
      skipped: "not_a_new_user",
    });

    expect(sendEmail).not.toHaveBeenCalled();
  });
});
