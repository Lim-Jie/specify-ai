import { createSlackDouble } from "@/app/_domains/integration/_helpers/slack/slack-test-double";
import { encryptSlackToken } from "@/app/_domains/integration/_services/slack/token-crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendSlackTestMessage } from "./send-slack-test-message";

vi.mock("@workspace/db", () => ({ prisma: {} }));

type FakeDb = NonNullable<Parameters<typeof sendSlackTestMessage>[1]>;

const botToken = "xoxb-1-2-made-up";
const updateLink = vi.fn();
const updateInstallation = vi.fn();

let slack: ReturnType<typeof createSlackDouble>;

type Rows = { membership?: object | null; link?: object | null };

function sendTest({
  membership = { id: "member_1" },
  link = { id: "link_1", channelId: "C1", channelName: "general" },
}: Rows = {}) {
  const db = {
    project: {
      findUnique: () => ({ organizationId: "org_1", name: "Shop <new>" }),
    },
    member: { findFirst: () => membership },
    slackInstallation: {
      findUnique: () => ({
        id: "installation_1",
        botToken: encryptSlackToken(botToken),
        healthState: "connected",
      }),
      updateMany: updateInstallation,
    },
    projectSlackLink: { findUnique: () => link, updateMany: updateLink },
  } as unknown as FakeDb;
  return sendSlackTestMessage({ projectId: "project_1", userId: "user_1" }, db);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SLACK_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  slack = createSlackDouble();
  slack.addToken(botToken);
  slack.channels.push({ id: "C1", name: "general" });
  vi.stubGlobal("fetch", slack.fetch);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("sendSlackTestMessage", () => {
  it("posts to the linked channel and puts a failing one back to work", async () => {
    await expect(sendTest()).resolves.toEqual({ channelName: "general" });

    expect(slack.messages).toEqual([
      expect.objectContaining({
        channel: "C1",
        text: "This is a test message from Specify. New comments on Shop &lt;new&gt; will appear in this channel.",
      }),
    ]);
    expect(updateLink).toHaveBeenCalledWith({
      where: { id: "link_1", channelId: "C1" },
      data: { linkHealthy: true, healthIssue: null },
    });
  });

  it("needs no button that leads to a server on this computer", async () => {
    await sendTest();

    expect(slack.calls).toHaveLength(1);
    expect(JSON.stringify(slack.messages[0]?.blocks)).toContain(
      "<http://localhost:3000/inbox|Open in Specify>",
    );
  });

  it("arrives as text alone when Slack refuses its blocks", async () => {
    slack.refuseBlocks();

    await expect(sendTest()).resolves.toEqual({ channelName: "general" });
    expect(slack.messages[0]?.text).toContain(
      "Open in Specify: http://localhost:3000/inbox",
    );
  });

  it("refuses a plain member and a person of another organization", async () => {
    await expect(sendTest({ membership: null })).rejects.toThrow(
      "Only owners and admins can send a test message.",
    );
    expect(slack.messages).toHaveLength(0);
  });

  it("asks for a channel first", async () => {
    await expect(sendTest({ link: null })).rejects.toThrow(
      "Choose a channel first.",
    );
  });

  it("says why the channel cannot be used, and marks it", async () => {
    Object.assign(slack.channels[0] ?? {}, { isArchived: true });

    await expect(sendTest()).rejects.toThrow("This channel is archived.");
    expect(updateLink).toHaveBeenCalledWith({
      where: { id: "link_1", channelId: "C1" },
      data: { linkHealthy: false, healthIssue: "is_archived" },
    });
  });

  it("marks the connection, not the channel, when the token is refused", async () => {
    slack.refuseToken(botToken, "token_revoked");

    await expect(sendTest()).rejects.toThrow("The token was revoked in Slack.");
    expect(updateLink).not.toHaveBeenCalled();
    expect(updateInstallation).toHaveBeenCalledOnce();
  });
});
