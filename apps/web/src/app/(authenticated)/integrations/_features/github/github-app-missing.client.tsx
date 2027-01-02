"use client";

import { isCloud } from "@/utils/environment/env";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { ServiceSetUp } from "../../_components/service-set-up";
import type { GetGitHubAppStatusOutput } from "../../_services/get-github-app-status";
import { GitHubAppSetUpForm } from "./github-app-set-up-form.client";

type GitHubAppMissingProps = {
  setUp: GetGitHubAppStatusOutput["setUp"];
};

/** A server with no usable GitHub App: what to do, or who can do it. */
export function GitHubAppMissing({ setUp }: GitHubAppMissingProps) {
  if (!setUp) {
    return (
      <p className="text-sm text-muted-foreground">
        {isCloud()
          ? "GitHub cannot be connected at the moment. Contact support."
          : "This server has no GitHub App yet, so no account can be connected. The administrator of the server can create one on this page."}
      </p>
    );
  }

  if (setUp.from === "settings") {
    return (
      <Alert>
        <AlertTitle>The GitHub App settings are incomplete</AlertTitle>
        <AlertDescription>
          Add {setUp.missingSettings.join(", ")} to the environment of this
          server, then restart it.
        </AlertDescription>
      </Alert>
    );
  }

  if (!setUp.canStore) {
    return (
      <Alert>
        <AlertTitle>This server cannot store a GitHub App yet</AlertTitle>
        <AlertDescription>
          Set VOICE_TOKEN_ENCRYPTION_KEY in the environment of this server, then
          restart it. It encrypts the keys of the App.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <ServiceSetUp
      explanation={
        <p>
          This server has no GitHub App yet. Create one on GitHub, and its keys
          are saved here, encrypted. You then choose the repositories to share.
        </p>
      }
    >
      <GitHubAppSetUpForm
        connectedOrganizations={setUp.connectedOrganizations}
      />
    </ServiceSetUp>
  );
}
