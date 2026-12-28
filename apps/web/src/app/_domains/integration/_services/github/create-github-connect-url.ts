import { getAuthBaseUrl } from "@/utils/url/get-auth-base-url";
import type { GitHubStateOwner } from "../../_helpers/github/github-state";
import { createGitHubState } from "./create-github-state";
import { findGitHubApp } from "./find-github-app";
import { getAppOctokit } from "./github-app";

/**
 * The GitHub page the connection continues on, with a fresh `state`:
 * `authorize` tells which accounts the person can reach, `install` adds the App
 * to one more. Null when GitHub does not recognise the App, so nobody is sent to
 * a page that does not exist.
 */
export async function createGitHubConnectUrl({
  owner,
  page,
  installationId,
}: {
  owner: GitHubStateOwner;
  page: "authorize" | "install";
  installationId?: number;
}) {
  const app = await findGitHubApp();
  if (!app?.clientId || !app.clientSecret) return null;

  const slug = await readAppSlug();
  if (!slug) return null;

  const state = await createGitHubState({
    purpose: "connect",
    owner,
    content: { installationId },
  });

  if (page === "install") {
    return `https://github.com/apps/${encodeURIComponent(slug)}/installations/new?${new URLSearchParams({ state })}`;
  }
  return `https://github.com/login/oauth/authorize?${new URLSearchParams({
    client_id: app.clientId,
    redirect_uri: `${getAuthBaseUrl()}/api/github/setup`,
    state,
  })}`;
}

async function readAppSlug() {
  try {
    const octokit = await getAppOctokit();
    const { data } = await octokit.request("GET /app");
    return data?.slug ?? null;
  } catch (error) {
    // The message alone: the error also carries the request.
    console.error(
      "[github] GitHub did not recognise the server's App:",
      error instanceof Error ? error.message : "unknown error",
    );
    return null;
  }
}
