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
import { Button } from "@workspace/ui/components/button";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { ServiceSummary } from "../../_components/service-summary";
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
      <ServiceSummary
        media={
          <Avatar>
            <AvatarImage
              src={installation.accountAvatarUrl ?? undefined}
              alt={installation.accountLogin}
            />
            <AvatarFallback>
              {installation.accountLogin.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        }
        name={installation.accountLogin}
        description={
          <>
            {installation.accountType} · Connected
            {installation.installedByName
              ? ` by ${installation.installedByName}`
              : ""}{" "}
            on{" "}
            {new Date(installation.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </>
        }
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a
                href={`https://github.com/${settingsPath}/installations/${installation.installationId}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Manage on GitHub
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
                  <AlertDialogTitle>Disconnect GitHub?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will remove the connection and unlink all repositories
                    from your projects. Existing GitHub issues will not be
                    deleted.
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

      {!receivesUpdates && (
        <p className="max-w-2xl text-sm text-muted-foreground">
          Issues are created on GitHub, but changes made to them there do not
          reach this server: GitHub cannot send it updates.
        </p>
      )}
    </div>
  );
}
