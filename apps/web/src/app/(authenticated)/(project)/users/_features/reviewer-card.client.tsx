"use client";

import { CardMetric } from "@/app/_components/card-metric";
import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { formatUsd } from "@/app/_domains/voice/_helpers/format-usage";
import { Badge } from "@workspace/ui/components/badge";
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
    <div className="relative flex flex-col gap-5 rounded-xl border bg-card p-5 transition-[box-shadow,border-color] hover:border-foreground/20 hover:shadow-sm">
      <div className="flex items-center gap-3">
        <ReviewerAvatar reviewer={reviewer} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">
            {/* Covers the card, under the copy button. */}
            <Link
              href={`/users/${reviewer.id}`}
              className="after:absolute after:inset-0 after:rounded-xl"
            >
              {reviewer.name}
            </Link>
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {reviewer.lastActiveAt
              ? `Active ${formatDistanceToNow(reviewer.lastActiveAt, { addSuffix: true })}`
              : "Not active yet"}
          </p>
        </div>
        {reviewer.isDeveloper && <Badge variant="outline">Developer</Badge>}
        {!reviewer.isActive && <Badge variant="secondary">Revoked</Badge>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <CardMetric label="Comments" value={reviewer.feedbackCount} />
        <CardMetric label="Conversations" value={reviewer.conversationCount} />
        <CardMetric label="Est. cost" value={formatUsd(reviewer.cost)} />
      </div>
      {reviewer.isActive && (
        <div className="border-t pt-4">
          {reviewer.pin ? (
            <div className="relative z-10">
              <ReviewerPinInvite pin={reviewer.pin} siteUrl={siteUrl} />
            </div>
          ) : (
            <p className="flex h-6 items-center text-xs text-muted-foreground">
              No PIN yet. Open the user to create one.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
