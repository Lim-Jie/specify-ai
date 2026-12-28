import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import { resolveProjectId } from "../../_helpers/resolve-project-id";

type GetProjectInput = {
  /** Public ID or internal ID, as the caller sent it. */
  project: string;
  /** The projects the Agent token's Organization owns: the read's whole scope. */
  organizationProjects: Array<{ id: string; publicId: string }>;
};

/**
 * A Project and what it is linked to in each Integration, null for one it does
 * not use. Names and addresses only: whatever a token reads here ends up in a
 * coding agent's context, so nothing of an Installation but its site's address.
 */
export async function getProject(
  { project, organizationProjects }: GetProjectInput,
  db: typeof prisma = prisma,
) {
  const projectId = resolveProjectId(project, organizationProjects);
  const row = projectId
    ? await db.project.findUnique({
        where: { id: projectId },
        select: {
          publicId: true,
          name: true,
          gitHubLink: {
            select: { repoFullName: true, autoCreateIssues: true },
          },
          jiraLink: {
            select: {
              jiraProjectKey: true,
              jiraProjectName: true,
              autoCreateIssues: true,
              jiraInstallation: { select: { siteUrl: true } },
            },
          },
          linearLink: {
            select: { teamKey: true, teamName: true, autoCreateIssues: true },
          },
          trelloLink: {
            select: { boardName: true, boardUrl: true, autoCreateIssues: true },
          },
          slackLink: { select: { channelName: true, enabled: true } },
        },
      })
    : null;

  if (!row) {
    // No period: this copy is the published agent API contract.
    throw new NotFoundError("Project not found");
  }

  const { gitHubLink, jiraLink, linearLink, trelloLink, slackLink } = row;
  return {
    id: row.publicId,
    name: row.name,
    integrations: {
      github: gitHubLink && {
        repository: gitHubLink.repoFullName,
        url: `https://github.com/${gitHubLink.repoFullName}`,
        createsIssues: gitHubLink.autoCreateIssues,
      },
      jira: jiraLink && {
        projectKey: jiraLink.jiraProjectKey,
        projectName: jiraLink.jiraProjectName,
        siteUrl: jiraLink.jiraInstallation.siteUrl,
        createsIssues: jiraLink.autoCreateIssues,
      },
      linear: linearLink && {
        teamKey: linearLink.teamKey,
        teamName: linearLink.teamName,
        createsIssues: linearLink.autoCreateIssues,
      },
      trello: trelloLink && {
        boardName: trelloLink.boardName,
        url: trelloLink.boardUrl,
        createsIssues: trelloLink.autoCreateIssues,
      },
      // Turned off, it announces nothing.
      slack: slackLink?.enabled ? { channelName: slackLink.channelName } : null,
    },
  };
}

export type GetProjectOutput = Awaited<ReturnType<typeof getProject>>;
