"use client";

import { CardMetric } from "@/app/_components/card-metric";
import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { formatCost } from "@/app/_domains/voice/_helpers/format-usage";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { ReviewerPinInvite } from "../_components/reviewer-pin-invite";
import type { ListReviewersOutput } from "../_services/list-reviewers";

type ReviewerCardProps = {
  reviewer: ListReviewersOutput[number];
  siteUrl: string;
};

export function ReviewerCard({ reviewer, siteUrl }: ReviewerCardProps) {
  return (
    <div className="relative flex flex-col gap-5 rounded-xl border bg-card p-6 transition-colors hover:border-foreground/25">
      <div className="flex items-center gap-3">
        <ReviewerAvatar reviewer={reviewer} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold">
            {/* Covers the card, under the copy button. */}
            <Link
              href={`/users/${reviewer.id}`}
              className="outline-none after:absolute after:inset-0 after:rounded-xl after:ring-ring focus-visible:after:ring-2"
            >
              {reviewer.name}
            </Link>
          </p>
          <p className="truncate text-sm text-muted-foreground">
            {reviewer.lastActiveAt
              ? `Active ${formatDistanceToNow(reviewer.lastActiveAt, { addSuffix: true })}`
              : "Not active yet"}
          </p>
        </div>
        {(reviewer.isDeveloper || !reviewer.isActive) && (
          <p className="flex shrink-0 flex-col items-end self-start text-sm text-muted-foreground">
            {reviewer.isDeveloper && <span>Developer</span>}
            {!reviewer.isActive && <span>Revoked</span>}
          </p>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <CardMetric label="Comments" value={reviewer.feedbackCount} />
        <CardMetric label="Conversations" value={reviewer.conversationCount} />
        <CardMetric label="Est. cost" value={formatCost(reviewer)} />
      </div>
      {reviewer.isActive && (
        <div className="border-t pt-5">
          {reviewer.pin ? (
            <div className="relative z-10">
              <ReviewerPinInvite pin={reviewer.pin} siteUrl={siteUrl} />
            </div>
          ) : (
            <p className="flex h-8.5 items-center text-sm text-muted-foreground">
              No PIN yet. Open the user to create one.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
