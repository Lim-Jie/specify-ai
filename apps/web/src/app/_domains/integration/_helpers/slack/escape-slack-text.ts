/**
 * Slack reads `&`, `<` and `>` as control characters in mrkdwn: unescaped, a
 * Reviewer's `<!channel>` notifies the whole channel and `<Button>` vanishes.
 */
export function escapeSlackText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
