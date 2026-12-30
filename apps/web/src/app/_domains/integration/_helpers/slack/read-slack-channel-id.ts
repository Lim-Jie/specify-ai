const CHANNEL_ID = /^[CG][A-Z0-9]{6,20}$/;

/**
 * The channel ID in what a person pastes: the ID itself, the link Slack copies
 * (`https://acme.slack.com/archives/C012AB3CD`) or the address of the channel
 * in a browser (`https://app.slack.com/client/T012AB3CD/C012AB3CD`).
 */
export function readSlackChannelId(input: string): string | null {
  const text = input.trim();
  if (CHANNEL_ID.test(text)) return text;

  const url = URL.parse(text);
  if (!url?.hostname.endsWith(".slack.com")) return null;

  const [page, first, second] = url.pathname.split("/").filter(Boolean);
  const id = page === "client" ? second : first;
  const isChannelPage = page === "archives" || page === "client";
  return isChannelPage && id && CHANNEL_ID.test(id) ? id : null;
}
