import { createAppAuth } from "@octokit/auth-app";
import { Octokit } from "@octokit/core";

import { isCloud } from "@/utils/environment/env";
import { requireEnv } from "@/utils/environment/require-env";

let privateKey: string | undefined;
function getPrivateKey() {
  return (privateKey ??= requireEnv(
    "GITHUB_PRIVATE_KEY",
    process.env.GITHUB_PRIVATE_KEY,
  ).replace(/\\n/g, "\n"));
}

if (isCloud()) getPrivateKey();

function getAppAuth() {
  return {
    appId: requireEnv("GITHUB_APP_ID", process.env.GITHUB_APP_ID),
    privateKey: getPrivateKey(),
  };
}

export function getAppOctokit() {
  return new Octokit({
    authStrategy: createAppAuth,
    auth: getAppAuth(),
  });
}

export function getInstallationOctokit(installationId: number) {
  return new Octokit({
    authStrategy: createAppAuth,
    auth: { ...getAppAuth(), installationId },
  });
}

/**
 * An Octokit acting as the User who authorized the App, from the one-time
 * `code` GitHub sends back when it asks for that authorization during an
 * installation.
 */
export async function getUserOctokit(code: string) {
  const { token } = await createAppAuth({
    ...getAppAuth(),
    clientId: requireEnv("GITHUB_CLIENT_ID", process.env.GITHUB_CLIENT_ID),
    clientSecret: requireEnv(
      "GITHUB_CLIENT_SECRET",
      process.env.GITHUB_CLIENT_SECRET,
    ),
  })({ type: "oauth-user", code });

  return new Octokit({ auth: token });
}
