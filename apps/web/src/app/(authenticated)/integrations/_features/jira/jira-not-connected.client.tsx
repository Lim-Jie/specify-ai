"use client";

import { Button } from "@workspace/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible";
import { JiraIcon } from "@workspace/ui/components/icons/jira-icon";
import type { GetJiraConnectionOptionsOutput } from "../../_services/get-jira-connection-options";
import { JiraApiTokenForm } from "./jira-api-token-form.client";
import { JiraStorageProblem } from "./jira-storage-problem";

type JiraNotConnectedProps = {
  options: GetJiraConnectionOptionsOutput;
};

export function JiraNotConnected({ options }: JiraNotConnectedProps) {
  const { canConnect, acceptsOAuth, acceptsApiToken, storageProblem } = options;

  if (!acceptsOAuth && !acceptsApiToken) {
    return (
      <p className="text-sm text-muted-foreground">
        Jira is not set up on this server.
      </p>
    );
  }
  if (!canConnect) {
    return (
      <p className="text-sm text-muted-foreground">
        No Jira site connected. An owner or admin of this organization can
        connect one.
      </p>
    );
  }
  if (storageProblem) return <JiraStorageProblem problem={storageProblem} />;

  const tokenForm = <JiraApiTokenForm submitLabel="Connect to Jira" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex max-w-2xl flex-col gap-2 text-sm text-muted-foreground">
        <p>
          No Jira site connected. Connect one to mirror feedback into Jira as
          issues with bidirectional status sync.
        </p>
        <p>
          Use a service account rather than a personal one. Jira issues are
          attributed to the connected account, and the connection breaks if that
          account loses Jira access.
        </p>
      </div>
      {acceptsOAuth ? (
        <Collapsible className="flex flex-wrap items-center gap-x-2.5 gap-y-5">
          <Button asChild>
            <a href="/api/jira/install">
              <JiraIcon aria-hidden />
              Connect to Jira
            </a>
          </Button>
          {acceptsApiToken && (
            <>
              <CollapsibleTrigger asChild>
                <Button variant="outline">Use an API token instead</Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="basis-full">
                {tokenForm}
              </CollapsibleContent>
            </>
          )}
        </Collapsible>
      ) : (
        tokenForm
      )}
    </div>
  );
}
