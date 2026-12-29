import { createSlackDouble } from "@/app/_domains/integration/_helpers/slack/slack-test-double";
import { encryptSlackToken } from "@/app/_domains/integration/_services/slack/token-crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listSlackChannels } from "./list-slack-channels";

vi.mock("@workspace/db", () => ({ prisma: {} }));

type FakeDb = NonNullable<Parameters<typeof listSlackChannels>[1]>;

const botToken = "xoxb-1-2-made-up";
const OAUTH_SCOPES = ["chat:write", "chat:write.public", "channels:read"];
const updateInstallation = vi.fn();

let slack: ReturnType<typeof createSlackDouble>;

function list(scope: string, membership: object | null = { id: "member_1" }) {
  const db = {
    project: { findUnique: () => ({ organizationId: "org_1", name: "Shop" }) },
    member: { findFirst: () => membership },
    slackInstallation: {
      findUnique: () => ({
        id: "installation_1",
        botToken: encryptSlackToken(botToken),
        scope,
        healthState: "connected",
      }),
      updateMany: updateInstallation,
    },
  } as unknown as FakeDb;
  return listSlackChannels({ projectId: "project_1", userId: "user_1" }, db);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SLACK_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  slack = createSlackDouble();
  slack.channels.push(
    { id: "C1", name: "general" },
    { id: "C2", name: "design", isPrivate: true, isMember: true },
    { id: "C3", name: "secret", isPrivate: true },
  );
  vi.stubGlobal("fetch", slack.fetch);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("listSlackChannels", () => {
  it("lists the private channels that the app was invited to", async () => {
    slack.addToken(botToken);

    await expect(list("channels:read,groups:read")).resolves.toEqual({
      channels: [
        { id: "C1", name: "general" },
        { id: "C2", name: "design" },
      ],
      isComplete: true,
      includesPrivate: true,
    });
  });

  it("keeps a connection made before that permission working", async () => {
    slack.addToken(botToken, { scopes: OAUTH_SCOPES });

    await expect(list(OAUTH_SCOPES.join(","))).resolves.toEqual({
      channels: [{ id: "C1", name: "general" }],
      isComplete: true,
      includesPrivate: false,
    });
  });

  it("refuses a plain member before it asks Slack", async () => {
    await expect(list("channels:read", null)).rejects.toThrow(
      "Only owners and admins can choose the Slack channel.",
    );
    expect(slack.calls).toHaveLength(0);
  });

  it("marks the connection when Slack refuses the token", async () => {
    slack.addToken(botToken, { refusedWith: "account_inactive" });

    await expect(list("channels:read")).rejects.toThrow(
      "The app was removed from Slack",
    );
    expect(updateInstallation).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          healthState: "reconnect_required",
          healthIssue: "account_inactive",
        },
      }),
    );
  });

  it("changes nothing when Slack only asks to wait", async () => {
    slack.addToken(botToken);
    slack.limitNextCalls(1, 12);

    await expect(list("channels:read")).rejects.toThrow(
      "Try again in 12 seconds.",
    );
    expect(updateInstallation).not.toHaveBeenCalled();
  });
});
