import { afterEach, beforeEach, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/lib/mailer/client", () => ({ mailer: {} }));
vi.mock("@/server/inngest", () => ({ inngest: { send } }));

const { emailVerification } = await import("./email-verification");

const user = {
  id: "user_1",
  email: "ada@example.com",
  emailVerified: true,
  name: "Ada",
  createdAt: new Date(),
  updatedAt: new Date(),
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

it("lets a verified User in while the job queue is away", async () => {
  send.mockRejectedValue(new Error("The job queue is away."));

  await expect(
    emailVerification.afterEmailVerification?.(user),
  ).resolves.toBeUndefined();
});
