"use client";

import { ExternalLink } from "lucide-react";
import type { GetProjectGitHubLinkOutput } from "../../_services/get-project-github-link";
import { UnlinkRepoButton } from "./unlink-repo/unlink-repo-button.client";
import { AutoCreateIssuesSwitch } from "./update-link/auto-create-issues-switch.client";

type LinkedRepoViewProps = {
  projectId: string;
  link: NonNullable<GetProjectGitHubLinkOutput>;
};

export function LinkedRepoView({ projectId, link }: LinkedRepoViewProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href={`https://github.com/${link.repoFullName}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-w-0 items-center gap-1.5 text-base font-medium underline-offset-4 hover:underline"
        >
          <span className="min-w-0 break-words">{link.repoFullName}</span>
          <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" />
        </a>
        <UnlinkRepoButton projectId={projectId} />
      </div>

      <AutoCreateIssuesSwitch
        projectId={projectId}
        checked={link.autoCreateIssues}
      />
    </div>
  );
}
