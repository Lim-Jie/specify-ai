import { prisma } from "@workspace/db";
import {
  feedbackStatusFromGitHubIssueState,
  isGitHubIssueStateMirroring,
  resolveGitHubStateToWrite,
} from "../../_helpers/github/status-mapping";
import type { TrackerAdapter } from "../apply-observed-issue-state";
import type { TrackerWriter } from "../converge-tracker";
import { getInstallationOctokit } from "./github-app";

/** GitHub behind Status convergence: two states, open or closed (ADR-0025). */
export function gitHubTrackerAdapter(
  db: typeof prisma = prisma,
): TrackerAdapter<"github"> & TrackerWriter<"github"> {
  async function readAccess(id: string) {
    const link = await db.feedbackIssueLink.findUniqueOrThrow({
      where: { id },
      select: {
        issueNumber: true,
        projectGitHubLink: {
          select: {
            repoOwner: true,
            repoName: true,
            gitHubInstallation: { select: { installationId: true } },
          },
        },
      },
    });
    const { repoOwner, repoName, gitHubInstallation } = link.projectGitHubLink;

    return {
      octokit: await getInstallationOctokit(gitHubInstallation.installationId),
      issue: {
        owner: repoOwner,
        repo: repoName,
        issue_number: link.issueNumber,
      },
    };
  }

  // GitHub answers 410 for a deleted Issue and 404 for one it no longer has, and
  // the same for every Issue of a repository the App lost or whose Issues are
  // switched off. Only the first has left for good.
  async function isGone(
    error: unknown,
    { octokit, issue }: Awaited<ReturnType<typeof readAccess>>,
  ) {
    if (!isNotFoundError(error)) return false;
    try {
      const { data } = await octokit.request("GET /repos/{owner}/{repo}", {
        owner: issue.owner,
        repo: issue.repo,
      });
      return data.has_issues;
    } catch (repoError) {
      if (isNotFoundError(repoError)) return false;
      throw repoError;
    }
  }

  return {
    tracker: "github",
    async readIssue({ id }) {
      const access = await readAccess(id);

      try {
        const { data } = await access.octokit.request(
          "GET /repos/{owner}/{repo}/issues/{issue_number}",
          access.issue,
        );
        return {
          state: { issueState: data.state === "closed" ? "closed" : "open" },
        };
      } catch (error) {
        if (await isGone(error, access)) return "missing";
        throw error;
      }
    },
    async writeStatus({ id, issueState }, status) {
      const { state, stateReason } = resolveGitHubStateToWrite(status);
      // Closed already mirrors Resolved, Rejected and Archived alike, so the
      // close reason is left as it was.
      if (issueState.issueState === state) return "nothing_to_write";

      const access = await readAccess(id);

      try {
        await access.octokit.request(
          "PATCH /repos/{owner}/{repo}/issues/{issue_number}",
          {
            ...access.issue,
            state,
            ...(stateReason && { state_reason: stateReason }),
          },
        );
        return { state: { issueState: state } };
      } catch (error) {
        if (await isGone(error, access)) return "missing";
        throw error;
      }
    },
    isMirroring: (state, status) =>
      isGitHubIssueStateMirroring(state.issueState, status),
    getImpliedStatus: (state) =>
      feedbackStatusFromGitHubIssueState(state.issueState),
  };
}

function isNotFoundError(error: unknown) {
  return (
    error instanceof Error &&
    "status" in error &&
    (error.status === 404 || error.status === 410)
  );
}
