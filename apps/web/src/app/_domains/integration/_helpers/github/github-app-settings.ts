import type { GitHubAppCredentials } from "../../_types/github-app";

export type GitHubAppSettings = {
  /** Null while the server cannot act as the App at all. */
  app: GitHubAppCredentials | null;
  /** The settings still needed before an account can be connected. */
  missing: string[];
};

/**
 * The GitHub App named by the server's environment, or null when no GITHUB_*
 * setting has a value. One value is enough to make the environment the only
 * source, so half of one App is never completed with half of another.
 */
export function readGitHubAppSettings(): GitHubAppSettings | null {
  const required = {
    GITHUB_APP_ID: process.env.GITHUB_APP_ID,
    GITHUB_PRIVATE_KEY: process.env.GITHUB_PRIVATE_KEY,
    GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
  };
  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;

  if (!webhookSecret && !Object.values(required).some(Boolean)) return null;

  const {
    GITHUB_APP_ID: appId,
    GITHUB_PRIVATE_KEY: privateKey,
    GITHUB_CLIENT_ID: clientId,
    GITHUB_CLIENT_SECRET: clientSecret,
  } = required;

  return {
    app:
      appId && privateKey
        ? {
            appId,
            privateKey: privateKey.replace(/\\n/g, "\n"),
            clientId: orNull(clientId),
            clientSecret: orNull(clientSecret),
            webhookSecret: orNull(webhookSecret),
          }
        : null,
    missing: Object.entries(required)
      .filter(([, value]) => !value)
      .map(([name]) => name),
  };
}

// Compose passes an unset variable on as an empty string.
function orNull(value: string | undefined) {
  return value === undefined || value === "" ? null : value;
}
