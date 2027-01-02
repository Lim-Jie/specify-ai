"use client";

import { useActiveOrganization } from "@/lib/auth";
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
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { ShieldOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ListAgentTokensOutput } from "../../_services/list-agent-tokens";

type AgentTokenItemProps = {
  token: ListAgentTokensOutput[number];
};

function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatScopes(scopes: string[]): string {
  return scopes
    .map((s) => {
      switch (s) {
        case "feedbacks:read":
          return "Read";
        case "feedbacks:update_status":
          return "Update status";
        case "feedbacks:create":
          return "Create";
        case "feedbacks:link":
          return "Link to GitHub and Jira";
        default:
          return s;
      }
    })
    .join(", ");
}

export function AgentTokenItem({ token }: AgentTokenItemProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { data: activeOrg } = useActiveOrganization();

  const invalidateTokens = () =>
    queryClient.invalidateQueries({
      queryKey: trpc.authenticated.integrations.agentToken.list.queryKey({
        organizationId: activeOrg?.id ?? "",
      }),
    });

  const revokeToken = useMutation(
    trpc.authenticated.integrations.agentToken.revoke.mutationOptions({
      onSuccess: async () => {
        await invalidateTokens();
        toast.success("Token revoked.");
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  const deleteToken = useMutation(
    trpc.authenticated.integrations.agentToken.delete.mutationOptions({
      onSuccess: async () => {
        await invalidateTokens();
        toast.success("Token deleted.");
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  if (!activeOrg?.id) return null;

  return (
    <div className="flex items-center gap-4 py-4 pr-3.5 pl-5 md:pl-6">
      <div className="grid min-w-0 flex-1 gap-x-10 gap-y-1 md:grid-cols-2 md:items-center">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="truncate text-base font-medium">{token.name}</span>
            {!token.isActive && <Badge variant="secondary">Revoked</Badge>}
          </span>
          <code className="truncate font-mono text-sm text-muted-foreground">
            specify_agent_••••{token.tokenLastFour}
          </code>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5 text-sm text-muted-foreground">
          <span>{formatScopes(token.scopes)}</span>
          <span>
            {token.lastUsedAt
              ? `Last used ${formatDate(token.lastUsedAt)}`
              : "Never used"}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* As wide as two buttons, so that the columns of all rows line up. */}
        <div className="flex w-18 shrink-0 justify-end gap-1">
          {token.isActive && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Revoke ${token.name}`}
                >
                  <ShieldOff />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Revoke token?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will immediately invalidate the token. Any agent using
                    it will lose access.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() =>
                      revokeToken.mutate({
                        organizationId: activeOrg.id,
                        tokenId: token.id,
                      })
                    }
                    variant="destructive"
                  >
                    Revoke
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${token.name}`}
              >
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete token?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete the token. This action cannot be
                  undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() =>
                    deleteToken.mutate({
                      organizationId: activeOrg.id,
                      tokenId: token.id,
                    })
                  }
                  variant="destructive"
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </div>
  );
}
