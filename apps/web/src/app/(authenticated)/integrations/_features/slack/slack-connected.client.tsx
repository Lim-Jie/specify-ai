"use client";

import { SLACK_APPS_URL } from "@/app/_domains/integration/_helpers/slack/build-slack-app-url";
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
import Link from "next/link";
import { toast } from "sonner";
import type { GetSlackInstallationOutput } from "../../_services/get-slack-installation";

type SlackConnectedProps = {
  installation: NonNullable<GetSlackInstallationOutput>;
  /** The way back, for a connection that no longer works. */
  children?: React.ReactNode;
};

export function SlackConnected({
  installation,
  children,
}: SlackConnectedProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const disconnectMutation = useMutation(
    trpc.authenticated.integrations.slack.disconnect.mutationOptions({
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey:
              trpc.authenticated.integrations.slack.getInstallation.queryKey(),
          }),
          queryClient.invalidateQueries({
            queryKey: trpc.authenticated.projects.slack.pathKey(),
          }),
        ]);
        toast.success("Slack disconnected.");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  const isTokenPasted = installation.connectionMethod === "bot_token";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col">
        <span className="font-medium">{installation.teamName}</span>
        <span className="text-sm text-muted-foreground">
          Connected {isTokenPasted ? "with a bot token" : "through Slack"}
          {installation.installedByName
            ? ` by ${installation.installedByName}`
            : ""}{" "}
          on{" "}
          {new Date(installation.createdAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
          .
        </span>
      </div>

      {children ?? (
        <p className="text-sm text-muted-foreground">
          {describeLinkedProjects(installation.linkedProjects)}{" "}
          <Link
            href="/settings"
            className="text-foreground underline underline-offset-4"
          >
            Open the project settings
          </Link>
          .
        </p>
      )}

      {installation.canManage && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm" className="self-start">
              Disconnect
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Disconnect Slack?</AlertDialogTitle>
              <AlertDialogDescription>
                This removes the connection and the channel of every project,
                and stops all Slack notifications. Existing messages in Slack
                are not deleted.
              </AlertDialogDescription>
              {isTokenPasted && (
                <p className="text-sm text-muted-foreground">
                  The token itself keeps working in Slack. To delete it, delete
                  the app on{" "}
                  <a
                    href={SLACK_APPS_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="text-foreground underline underline-offset-4"
                  >
                    your apps page in Slack
                  </a>
                  .
                </p>
              )}
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => disconnectMutation.mutate()}>
                Disconnect
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}

function describeLinkedProjects(count: number) {
  if (count === 0) {
    return "Next, choose a channel for each project in its settings. Nothing is sent before that.";
  }
  return count === 1
    ? "One project is linked to a channel."
    : `${count} projects are linked to a channel.`;
}
