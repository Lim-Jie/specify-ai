import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fakeJiraBasicAuthorization,
  jiraSiteTestDouble,
} from "../../_helpers/jira/jira-site-test-double";
import { encryptToken } from "./token-crypto";

const NOW = new Date("2026-06-01T12:00:00Z");
const CONNECTED_AT = new Date("2026-05-01T00:00:00Z");
const MINUTE = 60_000;

type UpdateArguments = { data: { nextIssueCheckAt?: Date | null } };

const { send, db } = vi.hoisted(() => ({
  send: vi.fn(),
  db: {
    jiraInstallation: {
      findUnique: vi.fn(),
      updateMany:
        vi.fn<(args: UpdateArguments) => Promise<{ count: number }>>(),
    },
    feedbackJiraIssueLink: { findMany: vi.fn() },
    projectJiraLink: { updateMany: vi.fn() },
  },
}));

vi.mock("@workspace/db", () => ({ prisma: db }));
vi.mock("@/server/inngest", () => ({ inngest: { send } }));

const { syncJiraIssueChanges } = await import("./sync-jira-issue-changes");

const AUTHORIZATION = fakeJiraBasicAuthorization("bot@acme.com", "api-token");

type IssueLink = {
  issueId: string;
  issueKey: string;
  issueStatusCategory: string;
  createdAt: Date;
  projectJiraLink: {
    id: string;
    jiraProjectId: string;
    linkHealthIssue: string | null;
  };
};

let site: ReturnType<typeof jiraSiteTestDouble>;
let links: IssueLink[];

/** An issue in Jira and the Issue link that mirrors it, in the same state. */
function mirror(id: string, change: Partial<IssueLink> = {}) {
  site.addIssue({ id, updatedAt: CONNECTED_AT });
  links.push({
    issueId: id,
    issueKey: `PAY-${id}`,
    issueStatusCategory: "new",
    createdAt: CONNECTED_AT,
    projectJiraLink: {
      id: "link_1",
      jiraProjectId: "10001",
      linkHealthIssue: null,
    },
    ...change,
  });
}

const sync = () => syncJiraIssueChanges("installation_1", NOW);

const sentEvents = () =>
  send.mock.calls
    .flatMap(([events]) => events as { name: string; data: object }[])
    .map(({ name, data }) => ({ name, ...data }));

const nextChecks = () =>
  db.jiraInstallation.updateMany.mock.calls.map(
    ([{ data }]) => data.nextIssueCheckAt,
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("JIRA_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  site = jiraSiteTestDouble();
  site.accept(AUTHORIZATION);
  vi.stubGlobal("fetch", site.fetch);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  links = [];
  db.jiraInstallation.updateMany.mockResolvedValue({ count: 1 });
  db.jiraInstallation.findUnique.mockResolvedValue({
    id: "installation_1",
    organizationId: "org_1",
    cloudId: site.cloudId,
    connectionMethod: "api_token",
    accountEmail: "bot@acme.com",
    accessToken: encryptToken("api-token"),
    healthState: "connected",
    issueChangesSince: CONNECTED_AT,
  });
  db.feedbackJiraIssueLink.findMany.mockImplementation(() =>
    Promise.resolve(links),
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("syncJiraIssueChanges", () => {
  it("sends what a webhook would have sent for an issue moved in Jira", async () => {
    mirror("1");
    mirror("2");
    site.moveIssue("2", "Done", NOW);

    await expect(sync()).resolves.toEqual({ changed: 1, deleted: 0 });

    expect(sentEvents()).toEqual([
      {
        name: "jira/webhook.issue",
        installationId: "installation_1",
        issueId: "2",
        webhookEvent: "jira:issue_updated",
      },
    ]);
    expect(nextChecks().at(-1)).toBeNull();
  });

  it("asks once for all issues, and sends nothing when none changed", async () => {
    for (let id = 1; id <= 1001; id += 1) mirror(String(id));

    await sync();

    expect(site.requests.map(({ path }) => path.split("/").at(-1))).toEqual([
      "bulkfetch",
      "bulkfetch",
    ]);
    expect(send).not.toHaveBeenCalled();
  });

  it("leaves a difference from before the connection alone", async () => {
    mirror("1", { createdAt: new Date("2026-01-01T00:00:00Z") });
    site.moveIssue("1", "Done", new Date("2026-02-01T00:00:00Z"));

    await sync();

    expect(send).not.toHaveBeenCalled();
  });

  it("reports an issue that is gone as deleted", async () => {
    mirror("1");
    site.deleteIssue("1");

    await expect(sync()).resolves.toEqual({ changed: 0, deleted: 1 });

    expect(sentEvents()).toMatchObject([
      { issueId: "1", webhookEvent: "jira:issue_deleted" },
    ]);
  });

  it("detaches nothing when the account no longer sees the Jira project", async () => {
    mirror("1");
    site.hideProject("10001");

    await expect(sync()).resolves.toEqual({ changed: 0, deleted: 0 });

    expect(send).not.toHaveBeenCalled();
    expect(db.projectJiraLink.updateMany).toHaveBeenCalledWith({
      where: { id: "link_1" },
      data: { linkHealthIssue: "stale_project" },
    });
  });

  it("clears that mark once the Jira project is back", async () => {
    mirror("1");
    links[0]!.projectJiraLink.linkHealthIssue = "stale_project";

    await sync();

    expect(db.projectJiraLink.updateMany).toHaveBeenCalledWith({
      where: { id: "link_1" },
      data: { linkHealthIssue: null },
    });
  });

  it("asks for a reconnect when the token is dead, and detaches nothing", async () => {
    mirror("1");
    site.refuse(AUTHORIZATION);

    await expect(sync()).resolves.toEqual({
      skipped: "reauthorization_required",
    });

    expect(db.jiraInstallation.updateMany).toHaveBeenCalledWith({
      where: { id: "installation_1", accessToken: expect.any(String) },
      data: { healthState: "reconnect_required" },
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({
      name: "jira/oauth.revoked",
      data: { installationId: "installation_1" },
    });
  });

  it.each([
    ["five minutes after an outage", 503, undefined, undefined],
    ["five minutes after a short limit", 429, "20", undefined],
    ["as long as Jira asks after a long one", 429, "900", 15 * MINUTE],
  ])("rests %s", async (_, status, retryAfter, longer) => {
    mirror("1");
    site.breakDown(status, retryAfter);

    await expect(sync()).resolves.toEqual({ skipped: "check_failed" });

    const expected = [new Date(NOW.getTime() + 5 * MINUTE)];
    if (longer) expected.push(new Date(NOW.getTime() + longer));
    expect(nextChecks()).toEqual(expected);
    expect(send).not.toHaveBeenCalled();
  });

  it("does nothing while another run or a rest holds the connection", async () => {
    db.jiraInstallation.updateMany.mockResolvedValue({ count: 0 });

    await expect(sync()).resolves.toEqual({ skipped: "not_due" });
    expect(site.requests).toHaveLength(0);
  });
});
