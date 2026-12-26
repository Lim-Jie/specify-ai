/**
 * How a round trip to GitHub ended, as the `github` parameter of the
 * integrations page carries it.
 */
export type GitHubReturn =
  | "connected"
  | "choose"
  | "unverified"
  | "partial-access"
  | "taken"
  | "other-account"
  | "expired"
  | "declined"
  | "failed"
  | "requested"
  | "forbidden"
  | "no-organization"
  | "app-unavailable"
  | "app-created"
  | "app-failed";
