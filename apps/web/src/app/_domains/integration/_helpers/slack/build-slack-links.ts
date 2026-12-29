import { isReachableByGitHub as isPublicAddress } from "../github/is-reachable-by-github";
import { escapeSlackText } from "./escape-slack-text";

type SlackLink = { label: string; url: string };

/**
 * The block that leads from a message to the dashboard. Slack documents no rule
 * for the address of a button, and refuses the whole message over a block it
 * does not take. So a server on this computer or in a private network gets
 * links in the text, and no button.
 */
export function buildSlackLinkBlock(links: SlackLink[]) {
  const section = {
    type: "section",
    text: {
      type: "mrkdwn",
      text: links
        .map(({ label, url }) => `<${escapeSlackText(url)}|${label}>`)
        .join(" · "),
    },
  };
  if (!links.every(({ url }) => isPublicAddress(url))) return section;

  const buttons = links.map(({ label, url }) => ({
    type: "button",
    text: { type: "plain_text", text: label },
    url,
  }));
  // A section holds a single accessory, so two buttons need an actions block.
  return buttons.length === 1
    ? { ...section, accessory: buttons[0] }
    : { type: "actions", elements: buttons };
}

/** The same links for a message without blocks, each with its bare address. */
export function formatSlackLinks(links: SlackLink[]): string {
  return links
    .map(({ label, url }) => `${label}: ${escapeSlackText(url)}`)
    .join("\n");
}
