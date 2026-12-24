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
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import type { GetLinearInstallationOutput } from "../../_services/get-linear-installation";

type LinearConnectedProps = {
  installation: NonNullable<GetLinearInstallationOutput>;
};

export function LinearConnected({ installation }: LinearConnectedProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const disconnectMutation = useMutation(
    trpc.authenticated.integrations.linear.disconnect.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey:
            trpc.authenticated.integrations.linear.getInstallation.queryKey(),
        });
        toast.success("Linear disconnected.");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  const needsReconnect = installation.healthState === "reconnect_required";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col">
        <span className="font-medium">{installation.linearOrgName}</span>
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

      {needsReconnect ? (
        <div className="flex flex-col gap-2 rounded-md border border-destructive/50 p-3">
          <span className="text-sm font-medium text-destructive">
            Reconnection required
          </span>
          <span className="text-sm text-muted-foreground">
            Linear refused to renew the authorization, likely because access was
            revoked or it went unused for 30 days. Reconnect to resume syncing.
            Your linked projects are kept.
          </span>
          <Button size="sm" className="self-start" asChild>
            <a href="/api/linear/install">Reconnect</a>
          </Button>
        </div>
      ) : null}

      <div className="flex gap-2">
        <Button variant="outline" size="sm" asChild>
          <a
            href={`https://linear.app/${installation.linearOrgUrlKey}/settings/api/applications`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Manage on Linear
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
              <AlertDialogTitle>Disconnect Linear?</AlertDialogTitle>
              <AlertDialogDescription>
                This will remove the connection and unlink all teams from your
                projects. Existing Linear issues will not be deleted.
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
