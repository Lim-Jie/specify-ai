"use client";

import { useNow } from "@/app/_hooks/use-now";
import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { isConversationLive } from "@/app/_domains/voice/_helpers/is-conversation-live";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { formatDistance } from "date-fns";
import Link from "next/link";
import { sortByLastActive } from "../_helpers/sort-by-last-active";

type ReviewerActivityListProps = {
  projectId: string;
};

/** Everyone in the Project and when each was last active. */
export function ReviewerActivityList({ projectId }: ReviewerActivityListProps) {
  const trpc = useTRPC();
  const now = useNow();
  const reviewersQuery = useQuery(
    trpc.authenticated.projects.reviewer.list.queryOptions({ projectId }),
  );

  return matchQueryStatus(reviewersQuery, {
    Loading: <Skeleton className="h-56 w-full rounded-xl" />,
    Errored: (error) => (
      <ActivityPanel count={null}>
        <p className="text-sm text-destructive">{getErrorMessage(error)}</p>
      </ActivityPanel>
    ),
    Empty: (
      <ActivityPanel count={0}>
        <p className="text-sm text-muted-foreground">No users yet.</p>
      </ActivityPanel>
    ),
    Success: ({ data: reviewers }) => (
      <ActivityPanel count={reviewers.length}>
        {/* On a phone it sits above the comments, which should stay in reach. */}
        <ul className="-mx-2 -mb-2 flex max-h-72 flex-col gap-1 overflow-y-auto lg:max-h-none">
          {sortByLastActive(reviewers).map((reviewer) => (
            <li key={reviewer.id}>
              <Link
                href={`/users/${reviewer.id}`}
                className="flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-accent"
              >
                <ReviewerAvatar reviewer={reviewer} size={36} />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block truncate text-base font-medium">
                    {reviewer.name}
                  </span>
                  {isConversationLive(reviewer.openConversationAt, now) ? (
                    <span className="flex items-center gap-1.5 text-success">
                      <span
                        className="size-1.5 rounded-full bg-success"
                        aria-hidden
                      />
                      Active now
                    </span>
                  ) : (
                    <span className="block truncate text-muted-foreground">
                      {reviewer.lastActiveAt
                        ? `Active ${formatDistance(reviewer.lastActiveAt, now, { addSuffix: true })}`
                        : "Not active yet"}
                    </span>
                  )}
                </span>
                {!reviewer.isActive && (
                  <span className="text-sm text-muted-foreground">Revoked</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </ActivityPanel>
    ),
  });
}

type ActivityPanelProps = {
  /** Null while it is not known. */
  count: number | null;
  children: React.ReactNode;
};

function ActivityPanel({ count, children }: ActivityPanelProps) {
  return (
    <aside className="flex flex-col gap-4 rounded-xl border bg-card p-6">
      <h2 className="text-lg font-semibold">
        Users{" "}
        {count !== null && (
          <span className="font-normal text-muted-foreground tabular-nums">
            {count}
          </span>
        )}
      </h2>
      {children}
    </aside>
  );
}
