/**
 * Connects through the real services against the Slack double, so what is
 * asserted is what a person would read and what would be stored.
 */

import { createSlackDouble } from "@/app/_domains/integration/_helpers/slack/slack-test-double";
import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateSlackConnectionSchema } from "./create-slack-connection.schema";

const { getFullOrganization, database } = vi.hoisted(() => ({
  getFullOrganization: vi.fn(),
  database: {
    member: { findFirst: vi.fn() },
    subscription: { findFirst: vi.fn() },
    slackInstallation: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      upsert: vi.fn(),
    },
    projectSlackLink: { updateMany: vi.fn(), deleteMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("@workspace/db", () => ({ prisma: database }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));

const { createSlackConnection } = await import("./create-slack-connection");
const { decryptSlackToken } =
  await import("@/app/_domains/integration/_services/slack/token-crypto");

const botToken = "xoxb-1-2-made-up";
const connect = (token = botToken) =>
  createSlackConnection({
    botToken: token,
    headers: new Headers(),
    userId: "user_1",
  });

let slack: ReturnType<typeof createSlackDouble>;

beforeEach(() => {
  vi.resetAllMocks();
  slack = createSlackDouble();
  slack.addToken(botToken);
  vi.stubGlobal("fetch", slack.fetch);
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("SLACK_TOKEN_ENCRYPTION_KEY", "");
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  getFullOrganization.mockResolvedValue({ id: "org_1" });
  database.member.findFirst.mockResolvedValue({ id: "member_1" });
  database.slackInstallation.findUnique.mockResolvedValue(null);
  database.slackInstallation.findFirst.mockResolvedValue(null);
  database.$transaction.mockImplementation(
    (run: (tx: typeof database) => Promise<unknown>) => run(database),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("createSlackConnection", () => {
  it("connects the workspace of the token and stores the token encrypted", async () => {
    await expect(connect()).resolves.toEqual({ teamName: "Acme" });

    const [{ where, create }] = database.slackInstallation.upsert.mock
      .calls[0] as [{ where: object; create: Record<string, string> }];
    expect(where).toEqual({ organizationId: "org_1" });
    expect(create).toMatchObject({
      organizationId: "org_1",
      slackTeamId: "T0ACME",
      slackTeamName: "Acme",
      botUserId: "U0SPECIFY",
      installedById: "member_1",
      connectionMethod: "bot_token",
      healthState: "connected",
      healthIssue: null,
    });
    expect(create.botToken).not.toContain(botToken);
    expect(decryptSlackToken(create.botToken ?? "")).toBe(botToken);
  });

  it("puts the channels back to work when the same workspace is connected again", async () => {
    database.slackInstallation.findUnique.mockResolvedValue({
      id: "installation_1",
      slackTeamId: "T0ACME",
    });

    await connect();

    expect(database.projectSlackLink.updateMany).toHaveBeenCalledWith({
      where: { slackInstallationId: "installation_1" },
      data: { linkHealthy: true, healthIssue: null },
    });
    expect(database.projectSlackLink.deleteMany).not.toHaveBeenCalled();
  });

  it("drops the channels of a workspace that another one replaces", async () => {
    database.slackInstallation.findUnique.mockResolvedValue({
      id: "installation_1",
      slackTeamId: "T0OTHER",
    });

    await connect();

    expect(database.projectSlackLink.deleteMany).toHaveBeenCalledWith({
      where: { slackInstallationId: "installation_1" },
    });
    expect(database.projectSlackLink.updateMany).not.toHaveBeenCalled();
  });

  it("asks for an owner or an admin of the active organization", async () => {
    database.member.findFirst.mockResolvedValue(null);

    await expect(connect()).rejects.toThrow(
      new ForbiddenError("Only owners and admins can connect Slack."),
    );
    expect(database.member.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: "org_1",
          userId: "user_1",
          role: { in: ["owner", "admin"] },
        },
      }),
    );
    expect(slack.calls).toHaveLength(0);
  });

  it("refuses a session with no active organization", async () => {
    getFullOrganization.mockResolvedValue(null);

    await expect(connect()).rejects.toThrow(
      new BadRequestError("No active organization."),
    );
  });

  it("asks for a paid plan on the cloud", async () => {
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");
    database.subscription.findFirst.mockResolvedValue(null);

    await expect(connect()).rejects.toThrow(
      "Slack is available on paid plans.",
    );
    expect(slack.calls).toHaveLength(0);
  });

  it("names the setting to add on a server that cannot encrypt", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");

    await expect(connect()).rejects.toThrow("VOICE_TOKEN_ENCRYPTION_KEY");
    expect(slack.calls).toHaveLength(0);
  });

  it.each([
    [
      "invalid_auth",
      "Slack does not accept this token. Copy the Bot User OAuth Token again.",
    ],
    [
      "token_revoked",
      "The token was revoked in Slack. Install the app again in Slack",
    ],
    ["account_inactive", "The app was removed from Slack"],
  ])("says what is wrong with a token refused as %s", async (code, reason) => {
    slack.refuseToken(botToken, code);

    await expect(connect()).rejects.toThrow(reason);
    expect(database.slackInstallation.upsert).not.toHaveBeenCalled();
  });

  it("names the permissions that the app lacks", async () => {
    slack.addToken(botToken, { scopes: ["chat:write", "channels:read"] });

    await expect(connect()).rejects.toThrow(
      "The app lacks these permissions: chat:write.public, groups:read.",
    );
    expect(database.slackInstallation.upsert).not.toHaveBeenCalled();
  });

  it("tells an outage of Slack from a wrong token", async () => {
    slack.goDown();

    await expect(connect()).rejects.toThrow("could not reach Slack");
  });

  it("does not say who else has connected the workspace", async () => {
    database.slackInstallation.upsert.mockRejectedValue(
      new Error("Unique constraint failed"),
    );
    database.slackInstallation.findFirst.mockResolvedValue({
      id: "installation_2",
    });

    await expect(connect()).rejects.toMatchObject({
      code: "CONFLICT",
      message:
        "This Slack workspace is already connected to another organization. Disconnect it there first, or choose another workspace.",
    });
  });

  it("does not take another database failure for a taken workspace", async () => {
    database.slackInstallation.upsert.mockRejectedValue(new Error("db down"));

    await expect(connect()).rejects.toThrow("db down");
  });
});

describe("CreateSlackConnectionSchema", () => {
  const readProblem = (token: string) =>
    CreateSlackConnectionSchema.safeParse({ botToken: token }).error?.issues[0]
      ?.message;

  it("takes a bot token, with the spaces of a paste around it", () => {
    expect(
      CreateSlackConnectionSchema.parse({ botToken: ` ${botToken}\n` }),
    ).toEqual({ botToken });
  });

  it.each([
    ["xoxp-1-2", "This is a user token."],
    ["xapp-1-2", "This is an app-level token."],
    ["xoxe.xoxb-1-2", "This token expires every 12 hours"],
    ["xoxb-1 2", "This token is not complete"],
    ["xoxb-1\r\nCookie: a", "This token is not complete"],
    ["", "Paste the Bot User OAuth Token."],
    ["hello", "Paste the Bot User OAuth Token."],
  ])("says what %j is instead", (token, problem) => {
    expect(readProblem(token)).toContain(problem);
  });
});
