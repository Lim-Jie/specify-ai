"use client";

import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { format, formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReviewerPinInvite } from "../../_components/reviewer-pin-invite";
import type { GetReviewerOutput } from "../_services/get-reviewer";
import { DeleteReviewerButton } from "./delete/delete-reviewer-button.client";
import { ReplaceReviewerPinButton } from "./replace-pin/replace-reviewer-pin-button.client";
import { RestoreReviewerButton } from "./restore/restore-reviewer-button.client";
import { RevokeReviewerButton } from "./revoke/revoke-reviewer-button.client";
import { StatusEmailSettings } from "./status-emails/status-email-settings.client";

type ReviewerSidePanelProps = {
  reviewer: GetReviewerOutput;
};

export function ReviewerSidePanel({ reviewer }: ReviewerSidePanelProps) {
  return (
    <aside className="flex flex-col gap-6 rounded-xl border bg-card p-6">
      <ReviewerAvatar reviewer={reviewer} size={56} />

      <dl className="flex flex-col gap-3 text-base">
        <Fact label="Access">{reviewer.isActive ? "Active" : "Revoked"}</Fact>
        <Fact label="Comments">{reviewer.feedback.length}</Fact>
        <Fact label="Conversations">
          {reviewer.conversationCount > 0 ? (
            <Link
              href={`/conversations?user=${reviewer.id}`}
              className="text-primary-text hover:underline"
            >
              {reviewer.conversationCount}
            </Link>
          ) : (
            0
          )}
        </Fact>
        <Fact label="Last active">
          {reviewer.lastActiveAt
            ? formatDistanceToNow(reviewer.lastActiveAt, { addSuffix: true })
            : "Never"}
        </Fact>
        <Fact label="Added">{format(reviewer.createdAt, "MMM d, yyyy")}</Fact>
      </dl>

      <StatusEmailSettings reviewer={reviewer} />

      {!reviewer.isFromVideo && <AccessActions reviewer={reviewer} />}
    </aside>
  );
}

type FactProps = {
  label: string;
  children: React.ReactNode;
};

function Fact({ label, children }: FactProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate tabular-nums">{children}</dd>
    </div>
  );
}

type AccessActionsProps = {
  reviewer: GetReviewerOutput;
};

function AccessActions({ reviewer }: AccessActionsProps) {
  const router = useRouter();

  return (
    <div className="flex flex-col gap-4 border-t pt-6">
      {reviewer.isActive && reviewer.pin && (
        <ReviewerPinInvite pin={reviewer.pin} siteUrl={reviewer.siteUrl} />
      )}
      <div className="flex flex-wrap items-center gap-2">
        {reviewer.isActive ? (
          <>
            <ReplaceReviewerPinButton reviewer={reviewer} />
            <RevokeReviewerButton
              reviewerId={reviewer.id}
              reviewerName={reviewer.name}
            />
          </>
        ) : (
          <>
            <RestoreReviewerButton reviewerId={reviewer.id} />
            <DeleteReviewerButton
              reviewerId={reviewer.id}
              reviewerName={reviewer.name}
              onDeleted={() => router.push("/users")}
            />
          </>
        )}
      </div>
    </div>
  );
}
