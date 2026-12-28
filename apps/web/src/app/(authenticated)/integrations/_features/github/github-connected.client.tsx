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
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import type { GetGitHubInstallationOutput } from "../../_services/get-github-installation";

type GitHubConnectedProps = {
  installation: NonNullable<GetGitHubInstallationOutput>;
  receivesUpdates: boolean;
};

export function GitHubConnected({
  installation,
  receivesUpdates,
}: GitHubConnectedProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const disconnectMutation = useMutation(
    trpc.authenticated.integrations.github.disconnect.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries(
          trpc.authenticated.integrations.github.pathFilter(),
        );
        toast.success("GitHub disconnected.");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  // GitHub keeps an organization's installations under its own settings.
  const settingsPath =
    installation.accountType === "Organization"
      ? `organizations/${installation.accountLogin}/settings`
      : "settings";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Avatar>
          <AvatarImage
            src={installation.accountAvatarUrl ?? undefined}
            alt={installation.accountLogin}
          />
          <AvatarFallback>
            {installation.accountLogin.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="font-medium">{installation.accountLogin}</span>
            <Badge variant="secondary">{installation.accountType}</Badge>
          </div>
          <span className="text-sm text-muted-foreground">
            Connected
            {installation.installedByName
              ? ` by ${installation.installedByName}`
              : ""}{" "}
            on{" "}
            {new Date(installation.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </span>
        </div>
      </div>

      {!receivesUpdates && (
        <p className="text-sm text-muted-foreground">
          Issues are created on GitHub, but changes made to them there do not
          reach this server: GitHub cannot send it updates.
        </p>
      )}

      <div className="flex gap-2">
        <Button variant="outline" size="sm" asChild>
          <a
            href={`https://github.com/${settingsPath}/installations/${installation.installationId}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Manage on GitHub
            <ExternalLink className="ml-1 size-3" />
          </a>
        </Button>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm">
              Disconnect
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Disconnect GitHub?</AlertDialogTitle>
              <AlertDialogDescription>
                This will remove the connection and unlink all repositories from
                your projects. Existing GitHub issues will not be deleted.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => disconnectMutation.mutate()}>
                Disconnect
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
