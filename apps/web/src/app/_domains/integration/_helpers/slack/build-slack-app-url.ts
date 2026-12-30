/** Where a person finds the Slack apps they created. */
export const SLACK_APPS_URL = "https://api.slack.com/apps";

/** What the app of a pasted token needs: to post, and to find a channel. */
export const SLACK_BOT_TOKEN_SCOPES = [
  "chat:write",
  "chat:write.public",
  "channels:read",
  "groups:read",
] as const;

/** Slack's own page for creating an app, with every setting filled in. */
export function buildSlackAppUrl(): string {
  const url = new URL(SLACK_APPS_URL);
  url.searchParams.set("new_app", "1");
  url.searchParams.set(
    "manifest_json",
    JSON.stringify({
      display_information: { name: "Specify" },
      features: { bot_user: { display_name: "Specify", always_online: false } },
      oauth_config: { scopes: { bot: SLACK_BOT_TOKEN_SCOPES } },
      settings: { token_rotation_enabled: false },
    }),
  );
  return url.href;
}

/** The permissions a token lacks, from the comma-separated list Slack gives. */
export function findMissingSlackScopes(grantedScopes: string): string[] {
  const granted = grantedScopes.split(",").map((scope) => scope.trim());
  return SLACK_BOT_TOKEN_SCOPES.filter((scope) => !granted.includes(scope));
}

/** Whether the app may see the private channels it was invited to. */
export function canSeePrivateSlackChannels(grantedScopes: string | null) {
  return (grantedScopes ?? "").split(",").includes("groups:read");
}
