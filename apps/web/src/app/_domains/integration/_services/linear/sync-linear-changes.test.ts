import {
  ACME_API_KEY,
  createAcmeLinearDouble,
} from "@/app/_domains/integration/_helpers/linear/linear-api-test-double";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { send } = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/inngest", () => ({ inngest: { send } }));

const { encryptToken } = await import("./token-crypto");
const { syncLinearChanges } = await import("./sync-linear-changes");

type Db = NonNullable<Parameters<typeof syncLinearChanges>[1]>;
type Link = { issueId: string; issueStateId: string; issueStateType: string };

const T0 = new Date("2026-01-01T10:00:00.000Z");
const minutesLater = (minutes: number) =>
  new Date(T0.getTime() + minutes * 60_000);

let linear: ReturnType<typeof createAcmeLinearDouble>;
let installation: Record<string, unknown>;
let links: Link[];
let linkHealthIssue: string | null;

const db = {
  linearInstallation: {
    findUnique: async () => installation,
    update: async ({ data }: { data: object }) => {
      Object.assign(installation, data);
    },
    updateMany: async ({ data }: { data: object }) => {
      Object.assign(installation, data);
    },
  },
  feedbackLinearIssueLink: {
    findMany: async ({ where }: { where: { issueId?: { in: string[] } } }) =>
      links
        .filter(({ issueId }) => where.issueId?.in.includes(issueId) ?? true)
        .map((link) => ({
          ...link,
          projectLinearLinkId: "link_1",
          projectLinearLink: { teamId: "team_web" },
        })),
  },
  projectLinearLink: {
    updateMany: async ({ data }: { data: { linkHealthIssue: string } }) => {
      linkHealthIssue = data.linkHealthIssue;
    },
  },
} as unknown as Db;

/** An issue in Todo that a comment is linked to. */
function linkIssue(updatedAt: Date) {
  const id = `issue_${linear.issues.size + 1}`;
  linear.issues.set(id, {
    id,
    identifier: `WEB-${linear.issues.size + 1}`,
    url: "https://linear.app/acme/issue/WEB-1",
    title: "A comment",
    description: "",
    teamId: "team_web",
    stateId: "todo",
    trashed: null,
    updatedAt: updatedAt.toISOString(),
  });
  links.push({
    issueId: id,
    issueStateId: "todo",
    issueStateType: "unstarted",
  });
  return id;
}

const look = ({ everyIssue = false, now = minutesLater(5) } = {}) =>
  syncLinearChanges({ installationId: "installation_1", everyIssue, now }, db);

/** The webhook events the look stood in for. */
const sentEvents = () =>
  send.mock.calls
    .flatMap(([events]) => events as { data: Record<string, unknown> }[])
    .map(({ data }) => data);

beforeEach(() => {
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  linear = createAcmeLinearDouble();
  vi.stubGlobal("fetch", linear.fetch);
  vi.useFakeTimers({ now: minutesLater(4), toFake: ["Date"] });
  send.mockReset().mockResolvedValue(undefined);
  links = [];
  linkHealthIssue = null;
  installation = {
    id: "installation_1",
    organizationId: "org_1",
    linearOrgId: "linear_org_acme",
    connectedWith: "api_key",
    healthState: "connected",
    accessToken: encryptToken(ACME_API_KEY),
    issuesSeenUntil: T0,
    issueChecksPausedUntil: null,
  };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("syncLinearChanges", () => {
  it("sends what the webhook would have sent for an issue that moved", async () => {
    const issueId = linkIssue(T0);
    linear.moveIssue(issueId, "Done");

    await look();

    expect(sentEvents()).toEqual([
      {
        action: "update",
        organizationId: "linear_org_acme",
        installationId: "installation_1",
        issue: { id: issueId },
      },
    ]);
    expect(installation.issuesSeenUntil).toEqual(minutesLater(4));
  });

  it("asks once per look, however many issues changed", async () => {
    linkIssue(minutesLater(1));
    linkIssue(minutesLater(2));

    await look();

    expect(linear.operations).toEqual(["LinearChanges"]);
  });

  it("says nothing of an issue that changed in another way, or is not linked", async () => {
    linkIssue(minutesLater(1));
    linear.moveIssue(linkIssue(T0), "Done");
    links.pop();

    await look();

    expect(send).not.toHaveBeenCalled();
  });

  it("only marks where to start on the first look", async () => {
    installation.issuesSeenUntil = null;
    linear.moveIssue(linkIssue(T0), "Done");

    await expect(look()).resolves.toEqual({ skipped: "first_look" });

    expect(send).not.toHaveBeenCalled();
    expect(linear.operations).toEqual([]);
    expect(installation.issuesSeenUntil).toEqual(minutesLater(5));
  });

  it("leaves an issue alone that moved before anything was looking", async () => {
    const issueId = linkIssue(T0);
    linear.moveIssue(issueId, "Done");
    installation.issuesSeenUntil = minutesLater(5);

    await look({ everyIssue: true });

    expect(send).not.toHaveBeenCalled();
  });

  it("goes on from the newest change it read when there are too many", async () => {
    linear = createAcmeLinearDouble({ pageSize: 1 });
    vi.stubGlobal("fetch", linear.fetch);
    const ids = [1, 2, 3, 4, 5].map((minute) =>
      linkIssue(minutesLater(minute)),
    );
    for (const id of ids) linear.issues.get(id)!.stateId = "done";

    await look();
    expect(sentEvents()).toHaveLength(4);
    expect(installation.issuesSeenUntil).toEqual(minutesLater(4));

    await look();
    expect(sentEvents().at(-1)).toMatchObject({ issue: { id: ids[4] } });
  });

  it("does not move on when the events could not be sent", async () => {
    linear.moveIssue(linkIssue(T0), "Done");
    send.mockRejectedValue(new Error("no event service"));

    await expect(look()).rejects.toThrow("no event service");

    expect(installation.issuesSeenUntil).toEqual(T0);
  });
});

describe("syncLinearChanges for a deleted issue", () => {
  it("reports a trashed one like the webhook", async () => {
    const issueId = linkIssue(T0);
    linear.trashIssue(issueId);

    await look();

    expect(sentEvents()).toMatchObject([
      { action: "remove", issue: { id: issueId } },
    ]);
  });

  it("finds one that is gone for good when it reads every issue", async () => {
    const issueId = linkIssue(T0);
    linear.issues.delete(issueId);

    await look({ everyIssue: true });

    expect(sentEvents()).toMatchObject([
      { action: "remove", issue: { id: issueId } },
    ]);
  });

  it("keeps the links of a team the key cannot see, and says so", async () => {
    linkIssue(T0);
    linear.keys.set(ACME_API_KEY, {
      ownerName: "Priya Raman",
      permissions: ["read", "createIssues"],
      teamIds: ["team_other"],
    });

    await look({ everyIssue: true });

    expect(send).not.toHaveBeenCalled();
    expect(linkHealthIssue).toBe("stale_team");
  });
});

describe("syncLinearChanges when Linear refuses", () => {
  it("waits as long as Linear asks", async () => {
    linkIssue(T0);
    linear.failWith({ retryAfterSeconds: 600 });

    await expect(look()).rejects.toThrow();

    expect(installation.issueChecksPausedUntil).toEqual(minutesLater(15));
    expect(installation.issuesSeenUntil).toEqual(T0);
  });

  it("waits a little after an outage", async () => {
    linear.failWith("unreachable");

    await expect(look()).rejects.toThrow();

    expect(installation.issueChecksPausedUntil).toEqual(minutesLater(8));
    expect(installation.healthState).toBe("connected");
  });

  it("asks for a new key when this one was deleted", async () => {
    linear.keys.delete(ACME_API_KEY);

    await expect(look()).resolves.toMatchObject({
      skipped: "connection_unavailable",
    });

    expect(installation.healthState).toBe("reconnect_required");
    expect(installation.issueChecksPausedUntil).toBeNull();
  });
});
