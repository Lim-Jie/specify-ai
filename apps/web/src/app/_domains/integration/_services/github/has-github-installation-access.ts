import { getUserOctokit } from "./github-app";

const PAGE_SIZE = 100;

/**
 * Whether the User who authorized the App during an installation can access
 * that installation. Anyone can type an `installation_id` into the setup
 * address, so GitHub's docs say to trust only the installations it lists for
 * the User's own access token. A `code` GitHub refuses (expired, already used,
 * or made up) answers `false`; any other failure is thrown.
 */
export async function hasGitHubInstallationAccess({
  code,
  installationId,
}: {
  code: string;
  installationId: number;
}) {
  let octokit;
  try {
    octokit = await getUserOctokit(code);
  } catch (error) {
    if (isRefusal(error)) return false;
    throw error;
  }

  for (let page = 1; ; page++) {
    const { data } = await octokit.request("GET /user/installations", {
      per_page: PAGE_SIZE,
      page,
    });

    if (data.installations.some(({ id }) => id === installationId)) {
      return true;
    }
    if (data.installations.length < PAGE_SIZE) return false;
  }
}

export type HasGitHubInstallationAccessOutput = Awaited<
  ReturnType<typeof hasGitHubInstallationAccess>
>;

// GitHub answers a refused `code` with a 4xx, which Octokit raises as an error
// carrying that status. A missing client secret throws without one.
function isRefusal(error: unknown) {
  return (
    error instanceof Error &&
    "status" in error &&
    typeof error.status === "number" &&
    error.status >= 400 &&
    error.status < 500
  );
}
