import { beforeEach, describe, expect, it, vi } from "vitest";

const { send } = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/inngest", () => ({ inngest: { send } }));
vi.mock("@/server/auth", () => ({
  auth: {
    api: { getFullOrganization: vi.fn().mockResolvedValue({ id: "org_1" }) },
  },
}));
vi.mock("@/app/_domains/integration/_services/jira/token-access", () => ({
  getValidJiraAccessToken: vi.fn().mockResolvedValue("oauth-token"),
}));
vi.mock("@/app/_domains/integration/_services/jira/jira-client", () => ({
  getAccessibleResources: vi
    .fn()
    .mockResolvedValue([
      { id: "cloud_1", url: "https://acme.atlassian.net", name: "Acme" },
    ]),
}));

const { selectJiraSite } = await import("./select-jira-site");

type Db = NonNullable<Parameters<typeof selectJiraSite>[1]>;

const update = vi.fn();

const select = (
  taken: { id: string } | null,
  linkedElsewhere: { siteUrl: string } | null = null,
) =>
  selectJiraSite(
    { cloudId: "cloud_1", headers: new Headers(), userId: "user_1" },
    {
      member: { findFirst: vi.fn().mockResolvedValue({ id: "member_1" }) },
      jiraInstallation: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce(taken)
          .mockResolvedValueOnce(linkedElsewhere),
        update,
      },
    } as unknown as Db,
  );

beforeEach(() => {
  send.mockReset().mockResolvedValue(undefined);
  update.mockReset().mockResolvedValue({ id: "installation_1" });
});

describe("selectJiraSite", () => {
  it("stores the chosen site", async () => {
    await expect(select(null)).resolves.toEqual({ success: true });
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("stores the chosen site while the job queue is away", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    send.mockRejectedValue(new Error("The job queue is away."));

    await expect(select(null)).resolves.toEqual({ success: true });
  });

  it("refuses a site another organization has connected", async () => {
    await expect(select({ id: "other" })).rejects.toMatchObject({
      code: "CONFLICT",
      message:
        "This Jira site is already connected to another organization on this server.",
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("refuses another site than the one with linked projects", async () => {
    await expect(
      select(null, { siteUrl: "https://old.atlassian.net" }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringContaining("linked to old.atlassian.net"),
    });
    expect(update).not.toHaveBeenCalled();
  });
});
