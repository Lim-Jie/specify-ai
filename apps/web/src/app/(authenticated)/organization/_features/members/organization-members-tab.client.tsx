"use client";

import { getRoleLabel } from "@/app/_domains/organization/_helpers/organization-roles";
import {
  useActiveMemberRole,
  useActiveOrganization,
  useSession,
} from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { resolveS3Url } from "@/utils/url/resolve-s3-url";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Skeleton } from "@workspace/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { Facehash } from "facehash";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { InvitationActionsDropdown } from "./invitation-actions-dropdown.client";
import { MemberActionsDropdown } from "./member-actions-dropdown.client";

export function OrganizationMembersTab() {
  const trpc = useTRPC();
  const { data: session } = useSession();
  const { data: activeOrg, refetch: refetchActiveOrg } =
    useActiveOrganization();
  const { data: memberRoleData } = useActiveMemberRole();

  const currentRole = memberRoleData?.role;

  const members = activeOrg?.members;

  const canManage = currentRole === "owner" || currentRole === "admin";
  const isOwner = currentRole === "owner";

  const invitationsQuery = useQuery(
    trpc.authenticated.organization.invitation.list.queryOptions(
      { organizationId: activeOrg?.id ?? "" },
      { enabled: !!activeOrg?.id && canManage },
    ),
  );

  // A failed invitation read owns its own row, so the empty state must not
  // claim the organization has no member at the same time. A count rather than
  // an empty-array fallback: the rows themselves come from `matchQueryStatus`
  // below, which keeps the error state distinct from "nothing to show".
  const invitationCount = invitationsQuery.data?.length ?? 0;

  const hasNoRows =
    (!members || members.length === 0) &&
    invitationCount === 0 &&
    // eslint-disable-next-line local/no-query-status-branch -- derives a boolean for the empty row, the rows themselves go through matchQueryStatus
    !invitationsQuery.isError;

  const leaveOrganization = useMutation(
    trpc.authenticated.organization.leave.mutationOptions({
      onSuccess: async () => {
        await refetchActiveOrg();
        toast.success("You have left the organization.");
      },
      onError: (error) => {
        toast.error(error.message || "Error leaving the organization.");
      },
    }),
  );

  const handleLeave = () => {
    if (!activeOrg) return;
    leaveOrganization.mutate({ organizationId: activeOrg.id });
  };

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-5 max-sm:w-full md:pl-6">Member</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members?.map((member) => {
            const isCurrentUser = member.userId === session?.user.id;
            const isMemberOwner = member.role === "owner";
            const memberName = member.user.name || member.user.email;

            return (
              <TableRow key={member.id}>
                <TableCell className="py-3 pl-5 wrap-anywhere whitespace-normal md:pl-6">
                  <div className="flex items-center gap-3">
                    <Avatar className="size-8 shrink-0 max-sm:hidden">
                      {member.user.image && (
                        <AvatarImage
                          src={
                            member.user.image.startsWith("http")
                              ? member.user.image
                              : resolveS3Url(member.user.image)
                          }
                          alt={memberName}
                        />
                      )}
                      <AvatarFallback>
                        <Facehash name={member.user.email} size={32} />
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col">
                      <span className="font-medium">{memberName}</span>
                      {member.user.name && (
                        <span className="text-sm text-muted-foreground">
                          {member.user.email}
                        </span>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell>{getRoleLabel(member.role)}</TableCell>
                <TableCell className="pr-3.5 text-right">
                  {isCurrentUser && !isMemberOwner && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={leaveOrganization.isPending}
                      onClick={handleLeave}
                    >
                      Leave
                    </Button>
                  )}
                  {canManage && !isCurrentUser && !isMemberOwner && (
                    <MemberActionsDropdown
                      memberId={member.id}
                      memberName={memberName}
                      memberRole={member.role}
                      isOwner={isOwner}
                    />
                  )}
                </TableCell>
              </TableRow>
            );
          })}

          {matchQueryStatus(invitationsQuery, {
            Loading: (
              <TableRow>
                <TableCell colSpan={3} className="px-5 md:px-6">
                  <Skeleton className="h-8 w-full" />
                </TableCell>
              </TableRow>
            ),
            Errored: (error) => (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="px-5 text-sm whitespace-normal text-destructive md:px-6"
                >
                  Failed to load the pending invitations.{" "}
                  {getErrorMessage(error)}
                </TableCell>
              </TableRow>
            ),
            // No pending invitation, or a member who cannot manage them: the
            // member rows above are the whole table.
            Empty: <></>,
            Success: ({ data }) => (
              <>
                {data.map((invitation) => (
                  <TableRow key={invitation.id}>
                    <TableCell className="py-3 pl-5 wrap-anywhere whitespace-normal md:pl-6">
                      <div className="flex items-center gap-3">
                        <Avatar className="size-8 shrink-0 max-sm:hidden">
                          <AvatarFallback>
                            <Mail aria-hidden className="size-4" />
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="text-muted-foreground">
                            {invitation.email}
                          </span>
                          <Badge variant="secondary">Pending</Badge>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {getRoleLabel(invitation.role ?? "member")}
                    </TableCell>
                    <TableCell className="pr-3.5 text-right">
                      <InvitationActionsDropdown
                        invitationId={invitation.id}
                        email={invitation.email}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </>
            ),
          })}

          {hasNoRows && (
            <TableRow>
              <TableCell
                colSpan={3}
                className="py-8 text-center text-muted-foreground"
              >
                No members
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
