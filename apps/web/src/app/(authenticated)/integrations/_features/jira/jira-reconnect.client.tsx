"use client";

import { Button } from "@workspace/ui/components/button";
import type { GetJiraConnectionOptionsOutput } from "../../_services/get-jira-connection-options";
import type { GetJiraInstallationOutput } from "../../_services/get-jira-installation";
import { JiraApiTokenForm } from "./jira-api-token-form.client";
import { JiraStorageProblem } from "./jira-storage-problem";

type JiraReconnectProps = {
  installation: NonNullable<GetJiraInstallationOutput>;
  siteHost: string;
  options: GetJiraConnectionOptionsOutput;
};

/** Why syncing stopped, and the way back that keeps the linked projects. */
export function JiraReconnect({
  installation,
  siteHost,
  options,
}: JiraReconnectProps) {
  return (
    <div className="flex flex-col gap-4 rounded-md border border-destructive/50 p-3">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-destructive">
          Reconnection required
        </span>
        <span className="text-sm text-muted-foreground">
          {describeProblem(installation)} Linked projects and issues are kept.
        </span>
      </div>

      <WayBack
        installation={installation}
        siteHost={siteHost}
        options={options}
      />
    </div>
  );
}

function WayBack({ installation, siteHost, options }: JiraReconnectProps) {
  const { canConnect, acceptsOAuth, acceptsApiToken, storageProblem } = options;

  if (!canConnect) {
    return (
      <p className="text-sm text-muted-foreground">
        An owner or admin of this organization can reconnect it.
      </p>
    );
  }
  if (storageProblem) return <JiraStorageProblem problem={storageProblem} />;

  // The way it was connected, unless this server no longer offers it.
  const usesApiToken = installation.connectionMethod === "api_token";
  if (acceptsApiToken && (usesApiToken || !acceptsOAuth)) {
    return (
      <JiraApiTokenForm
        current={{ siteHost, accountEmail: installation.accountEmail }}
        submitLabel="Reconnect"
      />
    );
  }
  return (
    <Button size="sm" className="self-start" asChild>
      <a href="/api/jira/install">Reconnect</a>
    </Button>
  );
}

function describeProblem({
  isTokenReadable,
  connectionMethod,
}: NonNullable<GetJiraInstallationOutput>) {
  if (!isTokenReadable) {
    return "The saved connection cannot be read, because the encryption key of this server has changed. Restore the key or reconnect.";
  }
  return connectionMethod === "api_token"
    ? "Atlassian no longer accepts the API token. It expired, it was deleted, or its account lost access. Paste a new one to resume syncing."
    : "The Jira authorization is no longer valid, likely because the authorizing user lost access. Reconnect to resume syncing.";
}
