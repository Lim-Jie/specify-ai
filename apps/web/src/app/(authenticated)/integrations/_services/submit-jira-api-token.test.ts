import {
  ALL_JIRA_SCOPES,
  fakeJiraBasicAuthorization,
  jiraSiteTestDouble,
} from "@/app/_domains/integration/_helpers/jira/jira-site-test-double";
import { decryptToken } from "@/app/_domains/integration/_services/jira/token-crypto";
import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const EMAIL = "bot@acme.com";
const TOKEN = "made-up-api-token";
const AUTHORIZATION = fakeJiraBasicAuthorization(EMAIL, TOKEN);

type UpsertArguments = {
  where: object;
  create: { accessToken: string };
  update: {
    issueChangesSince?: Date;
    projectLinks?: { updateMany: object[] };
  };
};

const { getFullOrganization, send, db } = vi.hoisted(() => ({
  send: vi.fn(),
  getFullOrganization: vi.fn(),
  db: {
    member: { findFirst: vi.fn() },
    jiraInstallation: {
      findMany: vi.fn(),
      upsert: vi.fn<(args: UpsertArguments) => Promise<{ id: string }>>(),
    },
  },
}));

vi.mock("@workspace/db", () => ({ prisma: db }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));
vi.mock("@/server/inngest", () => ({ inngest: { send } }));

const { submitJiraApiToken } = await import("./submit-jira-api-token");

type Roles = Record<string, string>;

/** Answers as the member table does, for the role the service asks about. */
function seedMembers(roles: Roles) {
  db.member.findFirst.mockImplementation(
    ({
      where,
    }: {
      where: { userId: string; organizationId: string; role: { in: string[] } };
    }) => {
      const role = roles[`${where.organizationId}/${where.userId}`];
      return Promise.resolve(
        role && where.role.in.includes(role) ? { id: "member_1" } : null,
      );
    },
  );
}

function readUpsert(): UpsertArguments {
  const [call] = db.jiraInstallation.upsert.mock.calls;
  assert(call, "Nothing was stored.");
  return call[0];
}

let site: ReturnType<typeof jiraSiteTestDouble>;

const submit = (change: { userId?: string; siteAddress?: string } = {}) =>
  submitJiraApiToken({
    siteAddress: site.host,
    email: EMAIL,
    apiToken: TOKEN,
    headers: new Headers(),
    userId: "owner_1",
    ...change,
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("JIRA_TOKEN_ENCRYPTION_KEY", "");
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "b".repeat(64));
  site = jiraSiteTestDouble();
  site.accept(AUTHORIZATION);
  vi.stubGlobal("fetch", site.fetch);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  getFullOrganization.mockResolvedValue({ id: "org_1" });
  seedMembers({
    "org_1/owner_1": "owner",
    "org_1/admin_1": "admin",
    "org_1/member_1": "member",
    "org_2/stranger_1": "owner",
  });
  db.jiraInstallation.findMany.mockResolvedValue([]);
  db.jiraInstallation.upsert.mockResolvedValue({ id: "installation_1" });
  send.mockResolvedValue(undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("submitJiraApiToken", () => {
  it.each(["owner_1", "admin_1"])(
    "stores the token encrypted for %s, once Atlassian accepted it",
    async (userId) => {
      await expect(submit({ userId })).resolves.toEqual({ success: true });

      const { where, create } = readUpsert();
      expect(where).toEqual({ organizationId: "org_1" });
      expect(create).toMatchObject({
        organizationId: "org_1",
        connectionMethod: "api_token",
        accountEmail: EMAIL,
        cloudId: site.cloudId,
        siteUrl: "https://acme.atlassian.net",
        siteName: "acme",
        refreshToken: null,
        tokenExpiresAt: null,
        healthState: "connected",
      });
      expect(JSON.stringify(create)).not.toContain(TOKEN);
      expect(decryptToken(create.accessToken)).toBe(TOKEN);
      expect(site.listIssues()).toHaveLength(0);
    },
  );

  it("says it connected when only the job queue is away", async () => {
    send.mockRejectedValue(new Error("The job queue is away."));

    await expect(submit()).resolves.toEqual({ success: true });
    expect(db.jiraInstallation.upsert).toHaveBeenCalledOnce();
  });

  it.each([
    ["a plain member", "member_1"],
    ["a member of another organization", "stranger_1"],
  ])("refuses %s before anything is sent", async (_, userId) => {
    await expect(submit({ userId })).rejects.toThrow(
      "Only owners and admins can connect Jira.",
    );
    expect(site.requests).toHaveLength(0);
    expect(db.jiraInstallation.upsert).not.toHaveBeenCalled();
  });

  it("refuses a session with no active organization", async () => {
    getFullOrganization.mockResolvedValue(null);

    await expect(submit()).rejects.toThrow("No active organization.");
  });

  it("refuses on the cloud, an owner included", async () => {
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");

    await expect(submit()).rejects.toThrow("An API token cannot be used here.");
    expect(site.requests).toHaveLength(0);
  });

  it("names the variable to set when the server cannot store a token", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");

    await expect(submit()).rejects.toThrow("JIRA_TOKEN_ENCRYPTION_KEY");
    expect(site.requests).toHaveLength(0);
  });

  it.each([
    [
      "a wrong token",
      () => site.refuse(AUTHORIZATION),
      /refused this email address and API token/,
    ],
    [
      "a token without scopes",
      () => site.accept(AUTHORIZATION, { scopes: null }),
      /created without scopes/,
    ],
    [
      "an account without Jira",
      () => site.accept(AUTHORIZATION, { canOpenJira: false }),
      /cannot open Jira on acme\.atlassian\.net/,
    ],
    [
      "an account that may not create issues",
      () => site.accept(AUTHORIZATION, { canCreateIssues: false }),
      /may not create issues/,
    ],
    ["a busy Atlassian", () => site.breakDown(429), /limiting requests/],
    ["an outage", () => site.breakDown(503), /could not be reached/],
    [
      "a dead network",
      () => vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError())),
      /could not be reached/,
    ],
  ])("says what is wrong with %s and saves nothing", async (_, setUp, copy) => {
    setUp();

    const failure = await submit().catch((error: unknown) => error);

    expect(failure).toMatchObject({ code: "BAD_REQUEST" });
    expect((failure as Error).message).toMatch(copy);
    expect(JSON.stringify([failure, (failure as Error).cause])).not.toContain(
      TOKEN,
    );
    expect(db.jiraInstallation.upsert).not.toHaveBeenCalled();
  });

  it.each(ALL_JIRA_SCOPES)("names the missing scope %s", async (missing) => {
    site.accept(AUTHORIZATION, {
      scopes: ALL_JIRA_SCOPES.filter((scope) => scope !== missing),
    });

    await expect(submit()).rejects.toThrow(`lacks the scope ${missing}.`);
    expect(db.jiraInstallation.upsert).not.toHaveBeenCalled();
  });

  it("says when no Jira site has the address", async () => {
    await expect(
      submit({ siteAddress: "nobody.atlassian.net" }),
    ).rejects.toThrow("No Jira Cloud site answers at nobody.atlassian.net.");
  });

  it("never follows a redirect of the site", async () => {
    const answer = vi.fn(
      (_input: string, _init?: RequestInit): Promise<Response> =>
        Promise.resolve(
          new Response(null, {
            status: 302,
            headers: { location: "http://169.254.169.254/" },
          }),
        ),
    );
    vi.stubGlobal("fetch", answer);

    await expect(submit()).rejects.toThrow("No Jira Cloud site answers");
    expect(answer).toHaveBeenCalledTimes(1);
    expect(answer.mock.calls[0]![1]).toMatchObject({ redirect: "manual" });
  });

  it("does not say who has a site that is taken", async () => {
    db.jiraInstallation.findMany.mockResolvedValue([
      {
        organizationId: "org_2",
        cloudId: site.cloudId,
        siteUrl: "https://acme.atlassian.net",
        connectionMethod: "oauth",
        _count: { projectLinks: 0 },
      },
    ]);

    const failure = await submit().catch((error: unknown) => error);

    expect(failure).toMatchObject({
      code: "CONFLICT",
      message:
        "This Jira site is already connected to another organization on this server.",
    });
    expect(db.jiraInstallation.upsert).not.toHaveBeenCalled();
  });

  describe("with a connection already there", () => {
    const own = {
      organizationId: "org_1",
      siteUrl: "https://acme.atlassian.net",
      connectionMethod: "api_token",
      _count: { projectLinks: 2 },
    };

    it("replaces the token and keeps the watch on older changes", async () => {
      db.jiraInstallation.findMany.mockResolvedValue([
        { ...own, cloudId: site.cloudId },
      ]);

      await submit();

      const { update } = readUpsert();
      expect(update).toMatchObject({ healthState: "connected" });
      expect(update).not.toHaveProperty("issueChangesSince");
      expect(update).not.toHaveProperty("projectLinks");
      expect(send).toHaveBeenCalledWith({
        name: "jira/webhooks.refresh-requested",
        data: { installationId: "installation_1" },
      });
    });

    it("forgets the webhooks an OAuth connection registered", async () => {
      db.jiraInstallation.findMany.mockResolvedValue([
        { ...own, cloudId: site.cloudId, connectionMethod: "oauth" },
      ]);

      await submit();

      const { update } = readUpsert();
      expect(update.issueChangesSince).toBeInstanceOf(Date);
      expect(update.projectLinks?.updateMany).toContainEqual({
        where: {},
        data: { webhookRegistrationId: null, webhookExpiresAt: null },
      });
    });

    it("refuses another site while projects are linked to this one", async () => {
      db.jiraInstallation.findMany.mockResolvedValue([
        { ...own, cloudId: "other", siteUrl: "https://old.atlassian.net" },
      ]);

      await expect(submit()).rejects.toThrow(
        "Your projects are linked to old.atlassian.net.",
      );
      expect(db.jiraInstallation.upsert).not.toHaveBeenCalled();
    });
  });
});
