import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSlackDouble } from "../../_helpers/slack/slack-test-double";
import { sendSlackMessage } from "./send-slack-message";
import { postMessage } from "./slack-client";

const botToken = "xoxb-1-2-made-up";
const words = {
  type: "section",
  text: { type: "mrkdwn", text: "The menu flickers" },
};
const picture = {
  type: "image",
  image_url: "https://cdn.example.com/shot.webp",
  alt_text: "Feedback screenshot",
};
const localButton = {
  type: "actions",
  elements: [
    {
      type: "button",
      text: { type: "plain_text", text: "Open in Specify" },
      url: "http://localhost:3000/inbox",
    },
  ],
};
const plainText =
  "The menu flickers\nOpen in Specify: http://localhost:3000/inbox";

let slack: ReturnType<typeof createSlackDouble>;

function send(blocks: Record<string, unknown>[], channel = "C1") {
  return sendSlackMessage({ blocks, text: "New feedback", plainText }, (form) =>
    postMessage({ botToken, channel, ...form }),
  );
}

beforeEach(() => {
  slack = createSlackDouble();
  slack.addToken(botToken);
  slack.channels.push(
    { id: "C1", name: "general" },
    { id: "C2", name: "old", isArchived: true },
  );
  vi.stubGlobal("fetch", slack.fetch);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("sendSlackMessage", () => {
  it("sends a message that Slack takes as it is", async () => {
    await send([words]);

    expect(slack.calls).toHaveLength(1);
    expect(slack.messages[0]).toMatchObject({
      text: "New feedback",
      blocks: [words],
    });
  });

  it("leaves out only the picture when that is enough", async () => {
    await send([words, picture]);

    expect(slack.calls).toHaveLength(2);
    expect(slack.messages[0]?.blocks).toEqual([words]);
  });

  it.each([
    ["without a picture", [words, localButton], 2],
    ["with one that is refused too", [words, picture, localButton], 3],
  ])(
    "sends text alone when Slack refuses a button, %s",
    async (_case, blocks, calls) => {
      await send(blocks);

      expect(slack.calls).toHaveLength(calls);
      expect(slack.messages).toHaveLength(1);
      expect(slack.messages[0]).toMatchObject({ text: plainText, blocks: [] });
    },
  );

  it("does not try again after a refusal for another reason", async () => {
    await expect(send([words, picture], "C2")).rejects.toMatchObject({
      code: "is_archived",
    });

    expect(slack.calls).toHaveLength(1);
    expect(slack.messages).toHaveLength(0);
  });
});
