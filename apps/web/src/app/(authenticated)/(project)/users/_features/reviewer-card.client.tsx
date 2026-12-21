"use client";

import { CardMetric } from "@/app/_components/card-metric";
import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { formatRinggit } from "@/app/_domains/voice/_helpers/format-usage";
import { Badge } from "@workspace/ui/components/badge";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import type { ListReviewersOutput } from "../_services/list-reviewers";

type ReviewerCardProps = {
  reviewer: ListReviewersOutput[number];
};

export function ReviewerCard({ reviewer }: ReviewerCardProps) {
  return (
    <Link
      href={`/users/${reviewer.id}`}
      className="flex flex-col gap-5 rounded-xl border bg-card p-5 transition-[box-shadow,border-color] hover:border-foreground/20 hover:shadow-sm"
    >
      <div className="flex items-center gap-3">
        <ReviewerAvatar reviewer={reviewer} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{reviewer.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {reviewer.lastActiveAt
              ? `Active ${formatDistanceToNow(reviewer.lastActiveAt, { addSuffix: true })}`
              : "Not active yet"}
          </p>
        </div>
        {!reviewer.isActive && <Badge variant="secondary">Revoked</Badge>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <CardMetric label="Comments" value={reviewer.feedbackCount} />
        <CardMetric label="Conversations" value={reviewer.conversationCount} />
        <CardMetric label="Est. cost" value={formatRinggit(reviewer.cost)} />
      </div>
    </Link>
  );
}
