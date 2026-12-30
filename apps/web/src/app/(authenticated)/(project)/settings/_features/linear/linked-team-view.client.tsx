"use client";

import { Alert, AlertDescription } from "@workspace/ui/components/alert";
import { ExternalLink } from "lucide-react";
import type { GetProjectLinearLinkOutput } from "../../_services/get-project-linear-link";
import { UnlinkTeamButton } from "./unlink-team/unlink-team-button.client";
import { AutoCreateIssuesSwitch } from "./update-link/auto-create-issues-switch.client";

type LinkedTeamViewProps = {
  projectId: string;
  link: NonNullable<GetProjectLinearLinkOutput>;
  workspaceUrlKey: string;
  /** The lost connection is already explained above, and comes first. */
  needsReconnect: boolean;
};

export function LinkedTeamView({
  projectId,
  link,
  workspaceUrlKey,
  needsReconnect,
}: LinkedTeamViewProps) {
  return (
    <div className="flex flex-col gap-4">
      {link.linkHealthIssue && !needsReconnect && (
        <Alert>
          <AlertDescription>
            {describeLinkIssue(link.linkHealthIssue)}
          </AlertDescription>
        </Alert>
      )}

      <div className="flex items-center gap-2">
        <a
          href={`https://linear.app/${workspaceUrlKey}/team/${link.teamKey}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-medium hover:underline"
        >
          {link.teamKey} · {link.teamName}
          <ExternalLink className="ml-1 inline size-3" />
        </a>
      </div>

      <AutoCreateIssuesSwitch
        projectId={projectId}
        checked={link.autoCreateIssues}
      />

      <UnlinkTeamButton projectId={projectId} />
    </div>
  );
}

function describeLinkIssue(issue: string) {
  switch (issue) {
    case "missing_permission":
      return "Linear refused the API key that connects it: the permission Create and update issues is missing. Replace the key on the Integrations page.";
    case "stale_team":
      return "This team can no longer be reached. It was deleted, or the connection on the Integrations page has no access to it.";
    default:
      return "Some Linear settings reference deleted states or labels. Re-pick them in the team settings on Linear, then save again to clear this warning.";
  }
}
