import { createAppAuth } from "@octokit/auth-app";
import { Octokit } from "@octokit/core";

import { IntegrationConfigurationError } from "../integration-configuration-error";
import { findGitHubApp } from "./find-github-app";

async function getApp() {
  const app = await findGitHubApp();
  if (!app) {
    throw new IntegrationConfigurationError(
      "This server has no GitHub App it can use.",
    );
  }
  return app;
}

export async function getAppOctokit() {
  const { appId, privateKey } = await getApp();
  return new Octokit({
    authStrategy: createAppAuth,
    auth: { appId, privateKey },
  });
}

export async function getInstallationOctokit(installationId: number) {
  const { appId, privateKey } = await getApp();
  return new Octokit({
    authStrategy: createAppAuth,
    auth: { appId, privateKey, installationId },
  });
}

/**
 * An Octokit acting as the User who authorized the App, from the one-time
 * `code` GitHub sends back with them.
 */
export async function getUserOctokit(code: string) {
  const { appId, privateKey, clientId, clientSecret } = await getApp();
  if (!clientId || !clientSecret) {
    throw new IntegrationConfigurationError(
      "GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET are not both set.",
    );
  }

  const { token } = await createAppAuth({
    appId,
    privateKey,
    clientId,
    clientSecret,
  })({ type: "oauth-user", code });

  return new Octokit({ auth: token });
}
