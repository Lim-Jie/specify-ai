/**
 * Whether a workspace can be connected through this server's own Slack app:
 * its keys are set, and Slack can send the person back. Slack refuses a return
 * address that is not https.
 */
export function isSlackOAuthAvailable(baseUrl: string): boolean {
  return Boolean(
    process.env.SLACK_CLIENT_ID &&
    process.env.SLACK_CLIENT_SECRET &&
    baseUrl.startsWith("https://"),
  );
}
