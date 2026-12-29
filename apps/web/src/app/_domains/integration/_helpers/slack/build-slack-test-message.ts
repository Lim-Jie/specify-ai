import { buildSlackLinkBlock, formatSlackLinks } from "./build-slack-links";
import { escapeSlackText } from "./escape-slack-text";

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

  const links = [{ label: "Open in Specify", url: `${baseUrl}/inbox` }];

  return {
    text,
    blocks: [
      { type: "section", text: { type: "mrkdwn", text } },
      buildSlackLinkBlock(links),
    ],
    plainText: `${text}\n${formatSlackLinks(links)}`,
  };
}
