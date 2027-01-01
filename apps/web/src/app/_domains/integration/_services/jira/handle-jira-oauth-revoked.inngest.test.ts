import { beforeEach, describe, expect, it, vi } from "vitest";

const { db, sendEmail } = vi.hoisted(() => ({
  db: {
    jiraInstallation: { findUnique: vi.fn(), update: vi.fn() },
    member: { findMany: vi.fn() },
  },
  sendEmail: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: db }));
vi.mock("@/lib/mailer/client", () => ({
  mailer: { emails: { send: sendEmail } },
}));
vi.mock("@/server/inngest", () => ({
  inngest: {
    createFunction: (_config: unknown, handler: unknown) => handler,
  },
}));

const { handleJiraOAuthRevoked } =
  await import("./handle-jira-oauth-revoked.inngest");

const run = () =>
  (handleJiraOAuthRevoked as unknown as (context: object) => unknown)({
    event: { data: { installationId: "installation_1" } },
  });

function seed(change: object) {
  db.jiraInstallation.findUnique.mockResolvedValue({
    id: "installation_1",
    siteName: "acme",
    healthState: "reconnect_required",
    connectionMethod: "api_token",
    reconnectNotifiedAt: null,
    organizationId: "org_1",
    organization: { name: "Acme" },
    ...change,
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  db.member.findMany.mockResolvedValue([{ user: { email: "owner@acme.com" } }]);
});

describe("handleJiraOAuthRevoked", () => {
  it.each([
    ["api_token", /API token expires or is deleted/],
    ["oauth", /revokes the authorization/],
  ])("tells the owner why a connection by %s ended", async (method, reason) => {
    seed({ connectionMethod: method });

    await expect(run()).resolves.toMatchObject({ notified: 1 });

    const [{ to, body }] = sendEmail.mock.calls[0]!;
    expect(to).toBe("owner@acme.com");
    expect((body as string).replace(/\s+/g, " ")).toMatch(reason);
  });

  it("counts as told when one address is refused, and not when every one is", async () => {
    db.member.findMany.mockResolvedValue([
      { user: { email: "gone@acme.com" } },
      { user: { email: "owner@acme.com" } },
    ]);
    seed({});

    sendEmail.mockRejectedValue(new Error("The mailer is away."));
    await expect(run()).rejects.toThrow("The mailer is away.");
    expect(db.jiraInstallation.update).not.toHaveBeenCalled();

    sendEmail.mockImplementation(({ to }: { to: string }) =>
      to === "gone@acme.com"
        ? Promise.reject(new Error("Recipient refused"))
        : Promise.resolve({}),
    );
    await expect(run()).resolves.toMatchObject({ notified: 1, failed: 1 });
    expect(db.jiraInstallation.update).toHaveBeenCalledWith({
      where: { id: "installation_1" },
      data: { reconnectNotifiedAt: expect.any(Date) },
    });
  });

  it("leaves a connection that was made again alone", async () => {
    seed({ healthState: "connected" });

    await expect(run()).resolves.toEqual({ skipped: "already_reconnected" });

    expect(db.jiraInstallation.update).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
