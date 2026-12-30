// The codes of docs.slack.dev that stay true until a person acts. Retrying one
// would not help, so the code is recorded and shown instead.
const CONNECTION_ERRORS: Record<string, string> = {
  account_inactive:
    "The app was removed from Slack, or the person who installed it left the workspace.",
  invalid_auth: "Slack does not accept this token.",
  token_expired: "The token has expired.",
  token_revoked: "The token was revoked in Slack.",
};

const POSTING_NOT_ALLOWED =
  "The workspace does not let the app post in this channel. Choose another channel, or ask an admin of the workspace.";

const CHANNEL_ERRORS: Record<string, string> = {
  channel_not_found:
    "Slack cannot find this channel. If it is private, type /invite @Specify in it, then try again.",
  ekm_access_denied: POSTING_NOT_ALLOWED,
  is_archived: "This channel is archived. Choose another channel.",
  missing_scope: "The app does not have the permission to use this channel.",
  no_permission: "The app does not have the permission to use this channel.",
  not_in_channel:
    "The app is not in this channel. Type /invite @Specify in it, then try again.",
  restricted_action: POSTING_NOT_ALLOWED,
  restricted_action_read_only_channel: POSTING_NOT_ALLOWED,
  restricted_action_thread_only_channel: POSTING_NOT_ALLOWED,
};

/** The health issue of a token this server stored but can no longer decrypt. */
export const UNREADABLE_SLACK_TOKEN = "unreadable_token";

export type SlackErrorScope = "connection" | "channel";

/** What a refusal breaks for good, or null when a later try may succeed. */
export function classifySlackError(code: string): SlackErrorScope | null {
  if (Object.hasOwn(CONNECTION_ERRORS, code)) return "connection";
  return Object.hasOwn(CHANNEL_ERRORS, code) ? "channel" : null;
}

/** Says in one or two sentences why Slack refused, or that it did not answer. */
export function describeSlackError(
  code: string | null,
  retryAfterSeconds?: number,
): string {
  if (code === null) {
    return "Specify could not reach Slack. Check that this server has internet access, then try again.";
  }
  if (code === "ratelimited" || code === "rate_limited") {
    return retryAfterSeconds
      ? `Slack received too many requests. Try again in ${retryAfterSeconds} seconds.`
      : "Slack received too many requests. Try again in a minute.";
  }
  if (code === UNREADABLE_SLACK_TOKEN) {
    return "The encryption key of this server has changed, so the stored token can no longer be read.";
  }
  return (
    CONNECTION_ERRORS[code] ??
    CHANNEL_ERRORS[code] ??
    `Slack refused the request with the error ${code}.`
  );
}

/**
 * The code in a stored health issue. One recorded before codes were stored
 * alone holds a whole sentence that ends with it.
 */
export function readSlackErrorCode(healthIssue: string): string {
  return healthIssue.slice(healthIssue.lastIndexOf(" ") + 1);
}
