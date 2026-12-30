import { createSlackDouble } from "@/app/_domains/integration/_helpers/slack/slack-test-double";
import { encryptSlackToken } from "@/app/_domains/integration/_services/slack/token-crypto";
import { BadRequestError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { linkSlackChannel } from "./link-slack-channel";

vi.mock("@workspace/db", () => ({ prisma: {} }));

type FakeDb = NonNullable<Parameters<typeof linkSlackChannel>[1]>;

const botToken = "xoxb-1-2-made-up";
const upsert = vi.fn();
const updateInstallation = vi.fn();

let slack: ReturnType<typeof createSlackDouble>;
let storedToken: string;

function link(channel: string) {
  const db = {
    project: { findUnique: () => ({ organizationId: "org_1", name: "Shop" }) },
    member: { findFirst: () => ({ id: "member_1" }) },
    slackInstallation: {
      findUnique: () => ({
        id: "installation_1",
        botToken: storedToken,
        healthState: "connected",
      }),
      updateMany: updateInstallation,
    },
    projectSlackLink: { upsert },
  } as unknown as FakeDb;
  return linkSlackChannel(
    { projectId: "project_1", channel, userId: "user_1" },
    db,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SLACK_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  storedToken = encryptSlackToken(botToken);
  slack = createSlackDouble();
  slack.addToken(botToken);
  slack.channels.push(
    { id: "C0GENERAL", name: "general" },
    { id: "C0DESIGN", name: "design", isPrivate: true },
    { id: "C0OLDSHOP", name: "old-shop", isArchived: true },
  );
  vi.stubGlobal("fetch", slack.fetch);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("linkSlackChannel", () => {
  it.each(["C0GENERAL", "https://acme.slack.com/archives/C0GENERAL"])(
    "links %s under the name Slack gives, and clears a stale failure",
    async (channel) => {
      await expect(link(channel)).resolves.toEqual({ channelName: "general" });

      expect(upsert).toHaveBeenCalledWith({
        where: { projectId: "project_1" },
        create: {
          projectId: "project_1",
          slackInstallationId: "installation_1",
          channelId: "C0GENERAL",
          channelName: "general",
        },
        update: {
          channelId: "C0GENERAL",
          channelName: "general",
          linkHealthy: true,
          healthIssue: null,
        },
      });
    },
  );

  it.each([
    ["general", "This is not a Slack channel."],
    ["C0UNKNOWN", "Slack cannot find this channel."],
    ["C0DESIGN", "type /invite @Specify in it"],
    ["C0OLDSHOP", "This channel is archived."],
  ])("refuses %s in words", async (channel, reason) => {
    await expect(link(channel)).rejects.toThrow(reason);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("asks Slack nothing for what is no channel", async () => {
    await expect(link("general")).rejects.toThrow(BadRequestError);
    expect(slack.calls).toHaveLength(0);
  });

  it("marks the connection when Slack refuses the token", async () => {
    slack.refuseToken(botToken, "token_revoked");

    await expect(link("C0GENERAL")).rejects.toThrow("The token was revoked");
    expect(updateInstallation).toHaveBeenCalledWith({
      where: { id: "installation_1", botToken: storedToken },
      data: { healthState: "reconnect_required", healthIssue: "token_revoked" },
    });
  });
});
