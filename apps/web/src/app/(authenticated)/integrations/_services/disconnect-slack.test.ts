import { createSlackDouble } from "@/app/_domains/integration/_helpers/slack/slack-test-double";
import { ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getFullOrganization } = vi.hoisted(() => ({
  getFullOrganization: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));

const { encryptSlackToken } =
  await import("@/app/_domains/integration/_services/slack/token-crypto");
const { disconnectSlack } = await import("./disconnect-slack");

type Db = NonNullable<Parameters<typeof disconnectSlack>[1]>;

const botToken = "xoxb-1-2-made-up";
const deleteMany = vi.fn();
let slack: ReturnType<typeof createSlackDouble>;

function disconnect(connectionMethod: string, member: object | null = {}) {
  return disconnectSlack({ headers: new Headers(), userId: "user_1" }, {
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    slackInstallation: {
      findUnique: vi.fn().mockResolvedValue({
        botToken: encryptSlackToken(botToken),
        connectionMethod,
      }),
      deleteMany,
    },
  } as unknown as Db);
}

function requestedMethods() {
  return slack.calls.map(({ method }) => method);
}

beforeEach(() => {
  slack = createSlackDouble();
  slack.addToken(botToken);
  vi.stubGlobal("fetch", slack.fetch);
  vi.stubEnv("SLACK_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  deleteMany.mockReset();
  getFullOrganization.mockResolvedValue({ id: "org_1" });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("disconnectSlack", () => {
  it("ends the token that Slack gave to the app", async () => {
    await disconnect("oauth");

    expect(requestedMethods()).toEqual(["auth.revoke"]);
    expect(deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { organizationId: "org_1" },
    });
  });

  it("leaves a pasted token valid, which is its owner's to revoke", async () => {
    await disconnect("bot_token");

    expect(slack.calls).toEqual([]);
    expect(deleteMany).toHaveBeenCalledOnce();
  });

  it("disconnects although Slack does not answer, without logging the token", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue();
    slack.goDown();

    await disconnect("oauth");

    expect(deleteMany).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledOnce();
    expect(JSON.stringify(warn.mock.calls.map(String))).not.toContain(botToken);
  });

  it("refuses a person who does not run the organization", async () => {
    await expect(disconnect("oauth", null)).rejects.toThrow(ForbiddenError);
    expect(slack.calls).toEqual([]);
    expect(deleteMany).not.toHaveBeenCalled();
  });
});
