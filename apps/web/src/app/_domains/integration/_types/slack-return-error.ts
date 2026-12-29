/** Why a round trip to Slack connected nothing, as the page's `error` parameter. */
export type SlackReturnError =
  | "slack_cancelled"
  | "slack_expired"
  | "slack_failed"
  | "slack_forbidden"
  | "slack_no_organization"
  | "slack_not_configured"
  | "slack_upgrade_required"
  | "slack_workspace_taken";
