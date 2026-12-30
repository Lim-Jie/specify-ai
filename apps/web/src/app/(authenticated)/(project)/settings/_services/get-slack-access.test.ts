import { encryptSlackToken } from "@/app/_domains/integration/_services/slack/token-crypto";
import {
  ForbiddenError,
  NotFoundError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSlackAccess } from "./get-slack-access";

vi.mock("@workspace/db", () => ({ prisma: {} }));

type FakeDb = NonNullable<Parameters<typeof getSlackAccess>[1]>;

type Rows = {
  project?: object | null;
  membership?: object | null;
  installation?: object | null;
};

function fakeDb({
  project = { organizationId: "org_1", name: "Shop" },
  membership = { id: "member_1" },
  installation = {
    id: "installation_1",
    botToken: encryptSlackToken("xoxb-1-2-made-up"),
    scope: "chat:write",
    healthState: "connected",
  },
}: Rows = {}) {
  return {
    project: { findUnique: vi.fn().mockResolvedValue(project) },
    member: { findFirst: vi.fn().mockResolvedValue(membership) },
    slackInstallation: { findUnique: vi.fn().mockResolvedValue(installation) },
  } as unknown as FakeDb;
}

const input = {
  projectId: "project_1",
  userId: "user_1",
  deniedMessage: "Only owners and admins can do this.",
};

beforeEach(() => vi.stubEnv("SLACK_TOKEN_ENCRYPTION_KEY", "a".repeat(64)));
afterEach(() => vi.unstubAllEnvs());

describe("getSlackAccess", () => {
  it("gives an owner or an admin the token of the project's organization", async () => {
    const db = fakeDb();

    await expect(getSlackAccess(input, db)).resolves.toMatchObject({
      projectName: "Shop",
      installation: { id: "installation_1" },
      botToken: "xoxb-1-2-made-up",
    });
    expect(db.member.findFirst).toHaveBeenCalledWith({
      where: {
        organizationId: "org_1",
        userId: "user_1",
        role: { in: ["owner", "admin"] },
      },
    });
    expect(db.slackInstallation.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: "org_1" } }),
    );
  });

  it("reports an unknown project as not found", async () => {
    await expect(
      getSlackAccess(input, fakeDb({ project: null })),
    ).rejects.toThrow(new NotFoundError("Project not found."));
  });

  it("refuses a plain member and a person of another organization", async () => {
    await expect(
      getSlackAccess(input, fakeDb({ membership: null })),
    ).rejects.toThrow(new ForbiddenError(input.deniedMessage));
  });

  it("reports an organization with no connected workspace as not found", async () => {
    await expect(
      getSlackAccess(input, fakeDb({ installation: null })),
    ).rejects.toThrow(new NotFoundError("No Slack workspace connected."));
  });

  it.each([
    { reason: "Slack refused the token", healthState: "reconnect_required" },
    { reason: "the token can no longer be read", healthState: "connected" },
  ])("sends the person to reconnect when $reason", async ({ healthState }) => {
    const db = fakeDb({
      installation: { id: "installation_1", botToken: "x:y:z", healthState },
    });

    await expect(getSlackAccess(input, db)).rejects.toThrow(
      PreconditionFailedError,
    );
  });
});
