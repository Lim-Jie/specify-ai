"use client";

import { SettingsCard } from "@/app/(authenticated)/_components/settings-section";
import { getRoleLabel } from "@/app/_domains/organization/_helpers/organization-roles";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@workspace/ui/components/alert";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import type { ReactNode } from "react";
import { AcceptInvitationButton } from "./accept-invitation/accept-invitation-button.client";
import { RejectInvitationButton } from "./reject-invitation/reject-invitation-button.client";

export function ReceivedInvitationsList() {
  const trpc = useTRPC();
  const invitationsQuery = useQuery(
    trpc.authenticated.organization.invitation.listReceived.queryOptions(),
  );

  return matchQueryStatus(invitationsQuery, {
    Loading: (
      <SettingsCard>
        <InvitationRow
          name={<Skeleton className="h-5 w-40" />}
          details={<Skeleton className="h-5 w-56" />}
        >
          <Skeleton className="h-8.5 w-40" />
        </InvitationRow>
      </SettingsCard>
    ),
    Errored: (
      <Alert variant="destructive">
        <AlertDescription>Unable to load invitations.</AlertDescription>
      </Alert>
    ),
    Empty: (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>No invitations</EmptyTitle>
          <EmptyDescription>
            You don&apos;t have any pending invitations.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    ),
    Success: ({ data }) => (
      <SettingsCard>
        {data.map((invitation) => (
          <InvitationRow
            key={invitation.id}
            name={invitation.organization.name}
            details={
              <>
                {getRoleLabel(invitation.role ?? "member")} · Expires on{" "}
                {new Date(invitation.expiresAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </>
            }
          >
            <RejectInvitationButton invitationId={invitation.id} />
            <AcceptInvitationButton
              invitationId={invitation.id}
              organizationId={invitation.organizationId}
            />
          </InvitationRow>
        ))}
      </SettingsCard>
    ),
  });
}

type InvitationRowProps = {
  name: ReactNode;
  details: ReactNode;
  children: ReactNode;
};

function InvitationRow({ name, details, children }: InvitationRowProps) {
  return (
    <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center md:px-6">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="text-base font-medium break-words">{name}</div>
        <div className="text-sm text-muted-foreground">{details}</div>
      </div>
      <div className="flex shrink-0 items-center gap-2.5">{children}</div>
    </div>
  );
}
