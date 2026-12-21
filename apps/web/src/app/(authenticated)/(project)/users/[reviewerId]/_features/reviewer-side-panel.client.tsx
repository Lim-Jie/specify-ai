"use client";

import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { Badge } from "@workspace/ui/components/badge";
import { format, formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { NewShareUrlBanner } from "../../_features/new-share-url-banner.client";
import type { GetReviewerOutput } from "../_services/get-reviewer";
import { DeleteReviewerButton } from "./delete/delete-reviewer-button.client";
import { RegenerateReviewerTokenButton } from "./regenerate/regenerate-reviewer-token-button.client";
import { RestoreReviewerButton } from "./restore/restore-reviewer-button.client";
import { RevokeReviewerButton } from "./revoke/revoke-reviewer-button.client";

type ReviewerSidePanelProps = {
  reviewer: GetReviewerOutput;
};

export function ReviewerSidePanel({ reviewer }: ReviewerSidePanelProps) {
  return (
    <aside className="flex flex-col gap-5 rounded-xl border bg-card p-5">
      <div className="flex flex-col items-start gap-3">
        <ReviewerAvatar reviewer={reviewer} size={72} />
        <h1 className="text-lg leading-tight font-semibold break-words">
          {reviewer.name}
        </h1>
      </div>

      <dl className="flex flex-col gap-2.5 text-sm">
        <Fact label="Access">
          <Badge variant={reviewer.isActive ? "outline" : "secondary"}>
            {reviewer.isActive ? "Active" : "Revoked"}
          </Badge>
        </Fact>
        <Fact label="Comments">{reviewer.feedback.length}</Fact>
        <Fact label="Conversations">
          {reviewer.conversationCount > 0 ? (
            <Link
              href={`/conversations?user=${reviewer.id}`}
              className="underline underline-offset-4"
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
  const [newShareUrl, setNewShareUrl] = React.useState<string | null>(null);

  return (
    <div className="flex flex-col gap-3 border-t pt-4">
      {newShareUrl && <NewShareUrlBanner shareUrl={newShareUrl} />}
      <div className="-mx-2 flex flex-wrap items-center gap-1">
        {reviewer.isActive ? (
          <>
            <RegenerateReviewerTokenButton
              reviewerId={reviewer.id}
              reviewerName={reviewer.name}
              onRegenerated={setNewShareUrl}
            />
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
