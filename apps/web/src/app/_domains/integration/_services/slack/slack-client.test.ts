import { createSlackDouble } from "../../_helpers/slack/slack-test-double";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getChannel,
  getTokenGrant,
  listChannels,
  postMessage,
} from "./slack-client";
import { SlackRequestError } from "./slack-request-error";

const botToken = "xoxb-1-2-made-up";

let slack: ReturnType<typeof createSlackDouble>;

beforeEach(() => {
  slack = createSlackDouble();
  slack.addToken(botToken);
  vi.stubGlobal("fetch", slack.fetch);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getTokenGrant", () => {
  it("reads the workspace, the bot and the permissions of a token", async () => {
    await expect(getTokenGrant(botToken)).resolves.toEqual({
      botToken,
      botUserId: "U0SPECIFY",
      scope: "chat:write,chat:write.public,channels:read,groups:read",
      teamId: "T0ACME",
      teamName: "Acme",
    });
  });

  it("carries Slack's code for a token it refuses", async () => {
    await expect(getTokenGrant("xoxb-other")).rejects.toMatchObject({
      name: "SlackRequestError",
      code: "invalid_auth",
    });
  });

  it("tells an outage from a refusal", async () => {
    slack.goDown();

    await expect(getTokenGrant(botToken)).rejects.toMatchObject({ code: null });
  });

  it("takes a page that is not Slack's answer for an outage", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response("<html>Bad gateway</html>")),
    );

    await expect(getTokenGrant(botToken)).rejects.toMatchObject({ code: null });
  });

  it("never puts the token in its error", async () => {
    slack.refuseToken(botToken, "token_revoked");

    const error: unknown = await getTokenGrant(botToken).catch(
      (refusal: unknown) => refusal,
    );

    expect(error).toBeInstanceOf(SlackRequestError);
    expect(JSON.stringify([error, String(error)])).not.toContain(botToken);
  });
});

describe("listChannels", () => {
  it("reads every page, up to what one call may take", async () => {
    for (let index = 0; index < 1200; index += 1) {
      slack.channels.push({ id: `C${index}`, name: `channel-${index}` });
    }

    const { channels, isComplete } = await listChannels({
      botToken,
      includePrivate: false,
    });

    expect(channels).toHaveLength(1200);
    expect(isComplete).toBe(true);
    expect(slack.calls).toHaveLength(2);
  });

  it("says so when the workspace has more channels than it reads", async () => {
    for (let index = 0; index < 3100; index += 1) {
      slack.channels.push({ id: `C${index}`, name: `channel-${index}` });
    }

    const { channels, isComplete } = await listChannels({
      botToken,
      includePrivate: false,
    });

    expect(channels).toHaveLength(2997);
    expect(isComplete).toBe(false);
  });

  it("asks for private channels only when told it may", async () => {
    slack.channels.push(
      { id: "C1", name: "general" },
      { id: "C2", name: "design", isPrivate: true, isMember: true },
    );

    const open = await listChannels({ botToken, includePrivate: false });
    const all = await listChannels({ botToken, includePrivate: true });

    expect(open.channels).toEqual([{ id: "C1", name: "general" }]);
    expect(all.channels.map(({ name }) => name)).toEqual(["general", "design"]);
  });
});

describe("getChannel", () => {
  it("finds a private channel only once the app was invited", async () => {
    const channel = { id: "C2", name: "design", isPrivate: true };
    slack.channels.push(channel);
    const ask = () => getChannel({ botToken, channelId: "C2" });

    await expect(ask()).rejects.toMatchObject({ code: "channel_not_found" });

    Object.assign(channel, { isMember: true });
    await expect(ask()).resolves.toEqual({
      id: "C2",
      name: "design",
      isArchived: false,
    });
  });
});

describe("postMessage", () => {
  it("waits for a slow answer, so that no retry posts again", async () => {
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort());
    vi.stubGlobal("fetch", (url: URL, init: RequestInit) => {
      init.signal?.throwIfAborted();
      return slack.fetch(url, init);
    });
    slack.channels.push({ id: "C1", name: "general" });

    await expect(getTokenGrant(botToken)).rejects.toMatchObject({ code: null });
    await expect(
      postMessage({ botToken, channel: "C1", text: "Hello" }),
    ).resolves.toMatchObject({ channel: "C1" });
  });

  it("reads how long Slack asks to wait", async () => {
    slack.limitNextCalls(1, 30);

    await expect(
      postMessage({ botToken, channel: "C1", blocks: [], text: "Hello" }),
    ).rejects.toMatchObject({ code: "ratelimited", retryAfterSeconds: 30 });
  });
});
