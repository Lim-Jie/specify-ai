import { escapeSlackText } from "./build-feedback-blocks";

type BuildSlackTestMessageParams = {
  projectName: string;
  baseUrl: string;
};

/** The message that proves a channel works, built like an announcement. */
export function buildSlackTestMessage({
  projectName,
  baseUrl,
}: BuildSlackTestMessageParams) {
  const text = `This is a test message from Specify. New comments on ${escapeSlackText(projectName)} will appear in this channel.`;

  return {
    text,
    blocks: [
      { type: "section", text: { type: "mrkdwn", text } },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Open in Specify" },
            url: `${baseUrl}/inbox`,
          },
        ],
      },
    ],
  };
}
