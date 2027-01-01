import { beforeEach, describe, expect, it, vi } from "vitest";

const { db, sendEmail } = vi.hoisted(() => ({
  db: {
    trelloInstallation: { findUnique: vi.fn(), update: vi.fn() },
    member: { findMany: vi.fn() },
  },
  sendEmail: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: db }));
vi.mock("@/lib/mailer/client", () => ({
  mailer: { emails: { send: sendEmail } },
}));
vi.mock("@/server/inngest", () => ({
  inngest: { createFunction: (_config: unknown, handler: unknown) => handler },
}));

const { handleTrelloOAuthRevoked } =
  await import("./handle-trello-oauth-revoked.inngest");

const run = () =>
  (handleTrelloOAuthRevoked as unknown as (context: object) => unknown)({
    event: { data: { installationId: "installation_1" } },
  });

beforeEach(() => {
  vi.resetAllMocks();
  db.trelloInstallation.findUnique.mockResolvedValue({
    id: "installation_1",
    memberDisplayName: "Specify Bot",
    connectionMethod: "oauth",
    healthState: "reconnect_required",
    reconnectNotifiedAt: null,
    organizationId: "org_1",
    organization: { name: "Acme" },
  });
  db.member.findMany.mockResolvedValue([
    { user: { email: "gone@acme.com" } },
    { user: { email: "owner@acme.com" } },
  ]);
});

describe("handleTrelloOAuthRevoked", () => {
  it("counts as told when one address is refused", async () => {
    sendEmail.mockRejectedValueOnce(new Error("Recipient refused"));

    await expect(run()).resolves.toMatchObject({ notified: 1, failed: 1 });

    expect(db.trelloInstallation.update).toHaveBeenCalledWith({
      where: { id: "installation_1" },
      data: { reconnectNotifiedAt: expect.any(Date) },
    });
  });

  it("tries again when every address was refused", async () => {
    sendEmail.mockRejectedValue(new Error("The mailer is away."));

    await expect(run()).rejects.toThrow("The mailer is away.");

    expect(db.trelloInstallation.update).not.toHaveBeenCalled();
  });
});
