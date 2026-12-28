"use client";

import type { GetGitHubAppStatusOutput } from "../../_services/get-github-app-status";
import { Button } from "@workspace/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible";
import { GithubIcon } from "@workspace/ui/components/icons/github-icon";
import { GitHubAccountPicker } from "./github-account-picker";
import { GitHubAppMissing } from "./github-app-missing.client";
import { GitHubAppSetUpForm } from "./github-app-set-up-form.client";

type GitHubNotConnectedProps = {
  status: GetGitHubAppStatusOutput;
};

export function GitHubNotConnected({ status }: GitHubNotConnectedProps) {
  const { isReady, canConnect, choices, setUp } = status;

  if (!isReady) return <GitHubAppMissing setUp={setUp} />;

  return (
    <div className="flex flex-col gap-4">
      {choices.length > 0 ? (
        <GitHubAccountPicker choices={choices} />
      ) : (
        <p className="text-sm text-muted-foreground">
          No GitHub account connected. Install the Specify GitHub App to enable
          automatic issue creation from feedback.
        </p>
      )}

      {canConnect && choices.length === 0 && (
        <Button asChild>
          <a href="/api/github/install">
            <GithubIcon aria-hidden className="size-4" />
            Connect to GitHub
          </a>
        </Button>
      )}
      {!canConnect && (
        <p className="text-sm text-muted-foreground">
          An owner or admin of this organization can connect one.
        </p>
      )}

      {setUp?.from === "dashboard" && setUp.canStore && (
        <Collapsible className="flex flex-col gap-4">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="self-start">
              Replace the GitHub App
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <GitHubAppSetUpForm
              connectedOrganizations={setUp.connectedOrganizations}
            />
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}
