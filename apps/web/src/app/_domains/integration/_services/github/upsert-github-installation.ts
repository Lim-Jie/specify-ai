import { prisma } from "@workspace/db";

import type { GitHubAccount } from "../../_helpers/github/github-account-choices";

/**
 * Records the Installation for the Organization, or refreshes the account
 * details of the one already recorded. An Installation belongs to one
 * Organization and an Organization has one, so it answers `taken` or
 * `other-account` rather than moving or adding one.
 */
export async function upsertGitHubInstallation(
  {
    organizationId,
    installedById,
    account: { installationId, login, type, avatarUrl },
  }: {
    organizationId: string;
    installedById: string;
    account: GitHubAccount;
  },
  db: typeof prisma = prisma,
) {
  const recorded = await db.gitHubInstallation.findMany({
    where: { OR: [{ installationId }, { organizationId }] },
    select: { id: true, installationId: true, organizationId: true },
  });

  if (recorded.some((row) => row.organizationId !== organizationId)) {
    return "taken";
  }
  if (recorded.some((row) => row.installationId !== installationId)) {
    return "other-account";
  }

  const accountColumns = {
    accountLogin: login,
    accountType: type,
    accountAvatarUrl: avatarUrl,
  };
  const [own] = recorded;

  if (own) {
    await db.gitHubInstallation.update({
      where: { id: own.id },
      data: accountColumns,
    });
  } else {
    // The installation id is unique, so of two Organizations connecting it at
    // once, one fails here.
    await db.gitHubInstallation.create({
      data: {
        organizationId,
        installationId,
        installedById,
        ...accountColumns,
      },
    });
  }
  return "connected";
}
