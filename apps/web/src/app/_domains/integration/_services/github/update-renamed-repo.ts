import { prisma } from "@workspace/db";

/**
 * Keeps the name of a linked repository the one GitHub uses now. GitHub
 * redirects an old name only until another repository takes it, and from then
 * on a Status would be written to an issue of that one.
 *
 * Scoped to the Installation the delivery came from: the id of a link is what a
 * User sent, so it alone must not show them the name of a repository.
 */
export async function updateRenamedRepo({
  repo,
  repoFullName,
}: {
  repo: { id: number; installationId: number };
  repoFullName: string;
}) {
  const [repoOwner, repoName] = repoFullName.split("/");
  if (!repoOwner || !repoName) return;

  await prisma.projectGitHubLink.updateMany({
    where: {
      repoId: repo.id,
      gitHubInstallation: { installationId: repo.installationId },
      repoFullName: { not: repoFullName },
    },
    data: { repoOwner, repoName, repoFullName },
  });
}
