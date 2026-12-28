import { prisma } from "@workspace/db";
import { randomUUID } from "crypto";
import {
  getGitHubChoicesIdentifier,
  type GitHubAccount,
  type GitHubAccountChoices,
} from "../../_helpers/github/github-account-choices";
import {
  GITHUB_STATE_LIFETIME_MS,
  type GitHubStateOwner,
} from "../../_helpers/github/github-state";
import type { GitHubReturn } from "../../_types/github-return";
import { getInstallationOctokit, getUserOctokit } from "./github-app";
import { upsertGitHubInstallation } from "./upsert-github-installation";

const PAGE_SIZE = 100;

type UserOctokit = Awaited<ReturnType<typeof getUserOctokit>>;

/**
 * Ends the authorization of the App: attaches the Installation the person chose,
 * or, when they have not chosen yet, records the accounts they can choose from.
 * `not-installed` means there is none, and the App has to be installed first.
 *
 * Anyone can type an `installation_id` into the setup address, so only the
 * installations GitHub lists for the person's own access token count.
 */
export async function completeGitHubConnection({
  code,
  owner,
  memberId,
  installationId,
}: {
  code: string;
  owner: GitHubStateOwner;
  memberId: string;
  installationId: number | undefined;
}): Promise<GitHubReturn | "not-installed"> {
  let octokit;
  try {
    octokit = await getUserOctokit(code);
  } catch (error) {
    const refusal = readRefusal(error);
    if (!refusal) throw error;
    // The App's own credentials are wrong, not the person's authorization.
    return refusal === "incorrect_client_credentials"
      ? "app-unavailable"
      : "unverified";
  }

  const accounts = await listUserAccounts(octokit);

  if (installationId === undefined) {
    return offerChoices(owner, accounts);
  }

  const account = accounts.find(
    (candidate) => candidate.installationId === installationId,
  );
  if (!account) return "unverified";
  if (!(await canOpenEveryRepository(octokit, installationId))) {
    return "partial-access";
  }

  const outcome = await upsertGitHubInstallation({
    organizationId: owner.organizationId,
    installedById: memberId,
    account,
  });
  if (outcome === "connected") await deleteChoices(owner);
  return outcome;
}

async function listUserAccounts(octokit: UserOctokit) {
  const accounts: GitHubAccount[] = [];

  for (let page = 1; ; page++) {
    const { data } = await octokit.request("GET /user/installations", {
      per_page: PAGE_SIZE,
      page,
    });

    for (const {
      id,
      account,
      suspended_at: suspendedAt,
    } of data.installations) {
      // An enterprise has no login, and the App is never installed on one.
      if (suspendedAt || !account || !("login" in account)) continue;
      accounts.push({
        installationId: id,
        login: account.login,
        type: account.type,
        avatarUrl: account.avatar_url || null,
      });
    }
    if (data.installations.length < PAGE_SIZE) return accounts;
  }
}

/**
 * GitHub lists an installation to anyone who can read one of its repositories,
 * while Specify shows the whole Organization all of them. Attaching one is
 * therefore left to people who can already open every repository in it.
 */
async function canOpenEveryRepository(
  userOctokit: UserOctokit,
  installationId: number,
) {
  const installationOctokit = await getInstallationOctokit(installationId);
  const [reachable, all] = await Promise.all([
    userOctokit.request(
      "GET /user/installations/{installation_id}/repositories",
      { installation_id: installationId, per_page: 1 },
    ),
    installationOctokit.request("GET /installation/repositories", {
      per_page: 1,
    }),
  ]);
  return reachable.data.total_count >= all.data.total_count;
}

async function offerChoices(
  owner: GitHubStateOwner,
  accounts: GitHubAccount[],
) {
  const taken = await prisma.gitHubInstallation.findMany({
    where: {
      installationId: { in: accounts.map((account) => account.installationId) },
      organizationId: { not: owner.organizationId },
    },
    select: { installationId: true },
  });
  const takenIds = new Set(taken.map(({ installationId }) => installationId));
  const choices: GitHubAccountChoices = accounts
    .filter(({ installationId }) => !takenIds.has(installationId))
    .map((account) => ({ ...account, key: randomUUID() }));

  await deleteChoices(owner);
  if (choices.length === 0) return "not-installed";

  await prisma.verification.create({
    data: {
      id: randomUUID(),
      identifier: getGitHubChoicesIdentifier(owner),
      value: JSON.stringify(choices),
      expiresAt: new Date(Date.now() + GITHUB_STATE_LIFETIME_MS),
    },
  });
  return "choose";
}

async function deleteChoices(owner: GitHubStateOwner) {
  await prisma.verification.deleteMany({
    where: { identifier: getGitHubChoicesIdentifier(owner) },
  });
}

// Octokit raises GitHub's refusal of a `code` as an error with a 4xx status and
// GitHub's reason in the body. A missing client secret throws without one.
function readRefusal(error: unknown) {
  if (
    !(error instanceof Error) ||
    !("status" in error) ||
    typeof error.status !== "number" ||
    error.status < 400 ||
    error.status >= 500
  ) {
    return null;
  }
  const { response } = error as { response?: { data?: { error?: string } } };
  return response?.data?.error ?? "refused";
}
