"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { ServiceSummary } from "../../_components/service-summary";
import type { GetJiraConnectionOptionsOutput } from "../../_services/get-jira-connection-options";
import type { GetJiraInstallationOutput } from "../../_services/get-jira-installation";
import { JiraApiTokenForm } from "./jira-api-token-form.client";
import { JiraApiTokensLink } from "./jira-api-tokens-link";
import { JiraReconnect } from "./jira-reconnect.client";

type JiraConnectedProps = {
  installation: NonNullable<GetJiraInstallationOutput>;
  options: GetJiraConnectionOptionsOutput;
};

export function JiraConnected({ installation, options }: JiraConnectedProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const disconnectMutation = useMutation(
    trpc.authenticated.integrations.jira.disconnect.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey:
            trpc.authenticated.integrations.jira.getInstallation.queryKey(),
        });
        toast.success("Jira disconnected.");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  const siteHost = new URL(installation.siteUrl).host;
  const usesApiToken = installation.connectionMethod === "api_token";
  const needsReconnect =
    installation.healthState === "reconnect_required" ||
    !installation.isTokenReadable;

  return (
    <div className="flex flex-col gap-4">
      <ServiceSummary
        name={installation.siteName}
        description={
          <>
            {siteHost}
            <br />
            Connected
            {installation.installedByName
              ? ` by ${installation.installedByName}`
              : ""}{" "}
            on{" "}
            {new Date(installation.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}{" "}
            {usesApiToken ? "with an API token" : "with Atlassian sign-in"}
            {installation.accountEmail
              ? ` of ${installation.accountEmail}`
              : ""}
            .
          </>
        }
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a
                href={installation.siteUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open in Jira
                <ExternalLink aria-hidden />
              </a>
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                >
                  Disconnect
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Disconnect Jira?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will remove the connection and unlink all projects from
                    this Jira site. Existing Jira issues will not be deleted.
                    {usesApiToken && (
                      <>
                        {" "}
                        The API token stays valid until it expires. Delete it
                        under{" "}
                        <JiraApiTokensLink>
                          API tokens in your Atlassian account
                        </JiraApiTokensLink>
                        .
                      </>
                    )}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={() => disconnectMutation.mutate()}
                  >
                    Disconnect
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        }
      />

      {needsReconnect ? (
        <JiraReconnect
          installation={installation}
          siteHost={siteHost}
          options={options}
        />
      ) : (
        <p className="max-w-2xl text-sm text-muted-foreground">
          {describeLinks(installation.linkedProjectCount)}{" "}
          <Link
            href="/settings"
            className="text-foreground underline underline-offset-4"
          >
            Open project settings
          </Link>
          .
          {!installation.receivesWebhooks &&
            " Changes made in Jira arrive within two minutes."}
        </p>
      )}

      {usesApiToken && !needsReconnect && options.canConnect && (
        <Collapsible className="flex flex-col gap-4">
          <CollapsibleTrigger asChild>
            <Button variant="outline" size="sm" className="self-start">
              Replace the API token
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <JiraApiTokenForm
              current={{ siteHost, accountEmail: installation.accountEmail }}
              submitLabel="Replace token"
            />
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}

function describeLinks(count: number) {
  if (count === 0) {
    return "Next, link a Jira project in the settings of a project, and new comments become issues there.";
  }
  return count === 1
    ? "1 project is linked to Jira."
    : `${count} projects are linked to Jira.`;
}
