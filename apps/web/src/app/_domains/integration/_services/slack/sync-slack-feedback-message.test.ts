/**
 * The announcement of a Feedback and its updates, sent to the Slack double: what
 * is asserted is what a channel shows and what is remembered of it.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSlackDouble } from "../../_helpers/slack/slack-test-double";
import type { FindSlackFeedbackOutput } from "./find-slack-feedback";
import { encryptSlackToken } from "./token-crypto";

const { getSignedAssetUrl } = vi.hoisted(() => ({
  getSignedAssetUrl: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/storage/get-signed-asset-url", () => ({ getSignedAssetUrl }));

const { syncSlackFeedbackMessage } =
  await import("./sync-slack-feedback-message");

type Feedback = NonNullable<FindSlackFeedbackOutput>;
type FakeDb = NonNullable<Parameters<typeof syncSlackFeedbackMessage>[1]>;

const botToken = "xoxb-1-2-made-up";
const database = {
  feedbackSlackMessage: { create: vi.fn(), update: vi.fn() },
  projectSlackLink: { updateMany: vi.fn() },
  slackInstallation: { updateMany: vi.fn() },
};

let slack: ReturnType<typeof createSlackDouble>;

type Overrides = {
  link?: object;
  installation?: object;
  slackMessage?: object | null;
  screenshot?: object | null;
  recordingId?: string | null;
};

function feedbackRow({
  link,
  installation,
  slackMessage = null,
  screenshot = null,
  recordingId = null,
}: Overrides = {}) {
  return {
    id: "feedback_1",
    ticketNumber: 12,
    comment: "The menu flickers",
    reviewer: { name: "Ada" },
    pageUrl: "https://shop.example.com/",
    browserName: "Chrome",
    os: "macOS",
    videoId: null,
    video: null,
    transcript: null,
    recordingId,
    screenshot,
    slackMessage,
    project: {
      ticketPrefix: "SHO",
      slackLink: {
        id: "link_1",
        channelId: "C1",
        enabled: true,
        linkHealthy: true,
        installation: {
          id: "installation_1",
          botToken: encryptSlackToken(botToken),
          healthState: "connected",
          ...installation,
        },
        ...link,
      },
    },
  } as unknown as Feedback;
}

function sync(
  overrides?: Overrides,
  status: "new" | "in_progress" | "resolved" = "new",
) {
  return syncSlackFeedbackMessage(
    { feedback: feedbackRow(overrides), status, actor: "human" },
    database as unknown as FakeDb,
  );
}

/** What the only message in the channel shows. */
const shown = () => JSON.stringify(slack.messages[0]?.blocks);

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SLACK_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  slack = createSlackDouble();
  slack.addToken(botToken);
  slack.channels.push(
    { id: "C1", name: "general" },
    { id: "C2", name: "earlier" },
  );
  vi.stubGlobal("fetch", slack.fetch);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the announcement of a Feedback", () => {
  it("is posted to the channel of its Project and remembered", async () => {
    await expect(sync()).resolves.toMatchObject({ posted: true });

    expect(slack.messages[0]?.channel).toBe("C1");
    expect(shown()).toContain("The menu flickers");
    expect(shown()).toContain("New");
    expect(database.feedbackSlackMessage.create).toHaveBeenCalledWith({
      data: {
        feedbackId: "feedback_1",
        projectSlackLinkId: "link_1",
        channelId: "C1",
        messageTs: slack.messages[0]?.ts,
      },
    });
  });

  it("shows the picture when Slack can open it", async () => {
    getSignedAssetUrl.mockResolvedValue("https://cdn.example.com/shot.png");

    await sync({ screenshot: { key: "shot.png" } });

    expect(shown()).toContain("https://cdn.example.com/shot.png");
  });

  it("leaves out a picture served from this computer", async () => {
    getSignedAssetUrl.mockResolvedValue(
      "http://localhost:3000/api/storage/shot.png",
    );

    await sync({ screenshot: { key: "shot.png" } });

    expect(slack.calls).toHaveLength(1);
    expect(shown()).not.toContain('"image"');
  });

  it("is sent without its picture when Slack cannot read the file", async () => {
    getSignedAssetUrl.mockResolvedValue("https://cdn.example.com/shot.webp");

    await expect(
      sync({ screenshot: { key: "shot.webp" } }),
    ).resolves.toMatchObject({ posted: true });

    expect(slack.messages).toHaveLength(1);
    expect(shown()).not.toContain('"image"');
  });

  it("leads to a server on this computer with links and no button", async () => {
    await sync({ recordingId: "recording_1" });

    expect(slack.calls).toHaveLength(1);
    expect(shown()).not.toContain('"button"');
    expect(shown()).toContain(
      "<http://localhost:3000/inbox?feedbackId=feedback_1|Open in Specify> · <http://localhost:3000/inbox?feedbackId=feedback_1&amp;player=true|Play recording>",
    );
  });

  it("leads to a server with a public address with a button", async () => {
    vi.stubEnv("BETTER_AUTH_URL", "https://specify.example.com");

    await sync();

    expect(slack.calls).toHaveLength(1);
    expect(shown()).toContain('"button"');
  });

  it("arrives as text alone when Slack refuses its blocks", async () => {
    slack.refuseBlocks();

    await expect(sync()).resolves.toMatchObject({ posted: true });

    expect(slack.messages).toHaveLength(1);
    expect(slack.messages[0]).toMatchObject({
      blocks: [],
      text: [
        "*SHO-12* · *Ada*",
        "The menu flickers",
        "https://shop.example.com/",
        "*Status:* 🆕 New",
        "Open in Specify: http://localhost:3000/inbox?feedbackId=feedback_1",
      ].join("\n"),
    });
  });

  it.each([
    [{ link: { enabled: false } }, "slack_link_disabled"],
    [{ link: { linkHealthy: false } }, "slack_link_unhealthy"],
    [
      { installation: { healthState: "reconnect_required" } },
      "slack_reconnect_required",
    ],
  ])("is not sent for %j", async (overrides, skipped) => {
    await expect(sync(overrides)).resolves.toEqual({ skipped });
    expect(slack.calls).toHaveLength(0);
  });

  it("marks the connection when Slack refuses the token", async () => {
    slack.refuseToken(botToken, "account_inactive");

    await sync();

    expect(database.slackInstallation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          healthState: "reconnect_required",
          healthIssue: "account_inactive",
        },
      }),
    );
    expect(database.projectSlackLink.updateMany).not.toHaveBeenCalled();
  });

  it("marks the channel when Slack refuses it", async () => {
    Object.assign(slack.channels[0] ?? {}, { isArchived: true });

    await sync();

    expect(database.projectSlackLink.updateMany).toHaveBeenCalledWith({
      where: { id: "link_1", channelId: "C1" },
      data: { linkHealthy: false, healthIssue: "is_archived" },
    });
  });

  it.each(["ratelimited", "an outage"])(
    "is left to the next try after %s",
    async (failure) => {
      if (failure === "ratelimited") slack.limitNextCalls(1, 5);
      else slack.goDown();

      await expect(sync()).rejects.toThrow("Slack chat.postMessage");
      expect(database.projectSlackLink.updateMany).not.toHaveBeenCalled();
      expect(database.slackInstallation.updateMany).not.toHaveBeenCalled();
    },
  );
});

describe("a status change", () => {
  const posted = { id: "message_1", channelId: "C1", messageTs: "" };

  beforeEach(async () => {
    await sync();
    posted.messageTs = slack.messages[0]?.ts ?? "";
  });

  it("updates the message in place", async () => {
    await expect(
      sync({ slackMessage: posted }, "in_progress"),
    ).resolves.toEqual({ updated: true });

    expect(slack.messages).toHaveLength(1);
    expect(shown()).toContain("In progress");
    expect(database.feedbackSlackMessage.update).toHaveBeenCalledOnce();
  });

  it("is written as text alone when Slack refuses the blocks", async () => {
    slack.refuseBlocks();

    await expect(
      sync({ slackMessage: posted }, "in_progress"),
    ).resolves.toEqual({ updated: true });

    expect(slack.messages).toHaveLength(1);
    expect(slack.messages[0]?.blocks).toEqual([]);
    expect(slack.messages[0]?.text).toContain("In progress");
  });

  it("gives up on a message that is gone, and blames no channel", async () => {
    slack.messages.length = 0;

    await expect(sync({ slackMessage: posted }, "resolved")).resolves.toEqual({
      skipped: "slack_message_not_editable",
    });
    expect(database.projectSlackLink.updateMany).not.toHaveBeenCalled();
  });

  it("gives up on a message of an app that was replaced", async () => {
    slack.addToken(botToken, { botUserId: "U0NEWAPP" });

    await expect(sync({ slackMessage: posted }, "resolved")).resolves.toEqual({
      skipped: "slack_message_not_editable",
    });
  });

  it("does not blame the channel linked now for an earlier one", async () => {
    const earlier = { ...posted, channelId: "C0GONE" };

    await sync({ slackMessage: earlier }, "resolved");

    expect(database.projectSlackLink.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "link_1", channelId: "C0GONE" } }),
    );
  });
});
