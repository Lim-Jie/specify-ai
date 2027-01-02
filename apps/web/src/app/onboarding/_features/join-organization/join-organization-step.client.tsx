"use client";

import { organization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import { toast } from "sonner";
import type { ListOnboardingInvitationsOutput } from "../../_services/list-onboarding-invitations";

type JoinOrganizationStepProps = {
  invitations: ListOnboardingInvitationsOutput;
  onSetUpOwnProject: () => void;
};

export function JoinOrganizationStep({
  invitations,
  onSetUpOwnProject,
}: JoinOrganizationStepProps) {
  const trpc = useTRPC();

  const acceptMutation = useMutation(
    trpc.onboarding.acceptInvitation.mutationOptions({
      onSuccess: async ({ organizationId }) => {
        await organization.setActive({ organizationId });
        window.location.assign("/inbox");
      },
      onError: (error) => {
        toast.error(getErrorMessage(error));
      },
    }),
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">You have been invited</h1>
        <p className="text-base text-muted-foreground">
          Join your team to see its projects and feedback. You can skip the
          project setup.
        </p>
      </div>

      <ul className="flex flex-col divide-y rounded-lg border">
        {invitations.map((invitation) => (
          <li
            key={invitation.id}
            className="flex items-center justify-between gap-4 p-4"
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-base font-medium">
                {invitation.organization.name}
              </span>
              <span className="truncate text-sm text-muted-foreground">
                Invited by {invitation.user.name}
                {invitation.role ? `, as ${invitation.role}` : ""}
              </span>
            </div>
            <Button
              // Each one is a choice, so none of several stands out.
              variant={invitations.length > 1 ? "outline" : "default"}
              disabled={acceptMutation.isPending}
              onClick={() =>
                acceptMutation.mutate({ invitationId: invitation.id })
              }
            >
              Join
            </Button>
          </li>
        ))}
      </ul>

      <Button
        variant="ghost"
        className="self-center"
        disabled={acceptMutation.isPending}
        onClick={onSetUpOwnProject}
      >
        Set up my own project instead
      </Button>
    </div>
  );
}
