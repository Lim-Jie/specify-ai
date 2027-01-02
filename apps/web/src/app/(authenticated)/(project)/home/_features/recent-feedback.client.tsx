"use client";

import { RelativeTime } from "@/app/_components/relative-time.client";
import {
  FeedbackLinkCard,
  FeedbackLinkList,
} from "@/app/_domains/feedback/_components/feedback-link-card";
import { matchesFeedbackSearch } from "@/app/_domains/feedback/_helpers/matches-feedback-search";
import { FeedbackLinkIcons } from "@/app/_domains/feedback/feedback-links/feedback-link-icons.client";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@workspace/ui/components/input-group";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Search } from "lucide-react";
import { useQueryState } from "nuqs";
import { useRef, useState } from "react";
import { FeedbackDetailPanel } from "../../inbox/_features/feedback-panel/feedback-detail-panel.client";
import type { ListFeedbackOutput } from "../../inbox/_services/list-feedback";
import {
  type CommentFilter,
  getEmptyFilterMessage,
  getFilterStatuses,
} from "../_helpers/comment-filter";
import {
  type CommentListState,
  getShownComments,
  selectCommentsByStatus,
  toggleComment,
  unselectHidden,
} from "../_helpers/comment-list-state";
import { SelectAllPopover } from "./bulk-status/select-all-popover.client";
import { SelectedComments } from "./bulk-status/selected-comments.client";
import { FeedbackStatusFilter } from "./feedback-status-filter.client";
import { useCommentFilter } from "./use-comment-filter";

type RecentFeedbackProps = {
  projectId: string;
};

/** The Feedback of everyone, the latest first, opened in place. */
export function RecentFeedback({ projectId }: RecentFeedbackProps) {
  const trpc = useTRPC();
  const [selectedFeedbackId, setSelectedFeedbackId] =
    useQueryState("feedbackId");
  const feedbackQuery = useQuery(
    trpc.authenticated.projects.feedback.list.queryOptions({ projectId }),
  );
  const selectedFeedback =
    feedbackQuery.data?.find((item) => item.id === selectedFeedbackId) ?? null;

  return (
    <section className="flex flex-col gap-4">
      {matchQueryStatus(feedbackQuery, {
        Loading: <RecentFeedbackSkeleton />,
        Errored: (error) => (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Failed to load comments</EmptyTitle>
              <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ),
        Empty: (
          <FeedbackList
            projectId={projectId}
            feedback={[]}
            onOpen={setSelectedFeedbackId}
          />
        ),
        Success: ({ data }) => (
          <FeedbackList
            projectId={projectId}
            // Archived ones are put away, so they are off this list.
            feedback={data.filter((item) => item.status !== "closed")}
            onOpen={setSelectedFeedbackId}
          />
        ),
      })}
      <FeedbackDetailPanel
        feedback={selectedFeedback}
        open={selectedFeedback !== null}
        onOpenChange={(open) => {
          if (!open) void setSelectedFeedbackId(null);
        }}
        projectId={projectId}
      />
    </section>
  );
}

/** The heading with its search, the filters, then the first comments. */
export function RecentFeedbackSkeleton() {
  return (
    <>
      <div className="flex h-10 items-center justify-between gap-2">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-10 w-60 max-sm:hidden" />
      </div>
      <Skeleton className="h-8.5 w-full max-w-120" />
      <Skeleton className="h-82 w-full rounded-xl" />
    </>
  );
}

type FeedbackListProps = {
  projectId: string;
  feedback: ListFeedbackOutput;
  onOpen: (feedbackId: string) => void;
};

function FeedbackList({ projectId, feedback, onOpen }: FeedbackListProps) {
  const { filter, setFilter, search, setSearch } = useCommentFilter();
  const [list, setList] = useState<CommentListState>({
    isExpanded: false,
    selectedIds: new Set(),
  });
  const headingRef = useRef<HTMLHeadingElement>(null);
  const found = feedback.filter((item) => matchesFeedbackSearch(item, search));
  const statuses: string[] | null = filter && getFilterStatuses(filter);
  const matching = statuses
    ? found.filter((item) => statuses.includes(item.status))
    : found;
  const shown = getShownComments(matching, list.isExpanded);

  // Set while rendering, so no frame shows a selection with hidden rows in it.
  const visibleList = unselectHidden(
    list,
    shown.map((item) => item.id),
  );
  if (visibleList !== list) setList(visibleList);
  const { selectedIds } = visibleList;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="rounded-sm text-xl font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Comments{" "}
          <span className="font-normal text-muted-foreground tabular-nums">
            {feedback.length}
          </span>
        </h2>
        {feedback.length > 0 && (
          <InputGroup className="w-full sm:w-60">
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by ID or comment"
              aria-label="Search by ID or comment"
            />
          </InputGroup>
        )}
      </div>
      {feedback.length > 0 && (
        <FeedbackStatusFilter
          // After the search, so each says how many it would show.
          feedback={found}
          value={filter}
          onChange={setFilter}
        />
      )}
      <SelectedComments
        projectId={projectId}
        selected={shown.filter((item) => selectedIds.has(item.id))}
        selectAll={
          <SelectAllPopover
            matching={matching}
            onSelect={(chosen) =>
              setList((current) =>
                selectCommentsByStatus(current, matching, chosen),
              )
            }
          />
        }
        onClear={() =>
          setList((current) => ({ ...current, selectedIds: new Set() }))
        }
        returnFocusRef={headingRef}
      />
      {shown.length === 0 ? (
        <p className="py-16 text-center text-base text-muted-foreground">
          {getEmptyMessage(feedback.length, search, filter)}
        </p>
      ) : (
        <FeedbackLinkList>
          {shown.map((item) => (
            <li key={item.id}>
              <FeedbackLinkCard
                feedback={{
                  ...item,
                  title: item.comment,
                  imageUrl: item.screenshotAfterUrl ?? item.screenshotUrl,
                }}
                onOpen={() => onOpen(item.id)}
                controls={<FeedbackLinkIcons feedback={item} />}
                selection={{
                  isSelected: selectedIds.has(item.id),
                  onToggle: () =>
                    setList((current) => toggleComment(current, item.id)),
                }}
              >
                <span className="min-w-0 wrap-anywhere">
                  {item.reviewer.name && `${item.reviewer.name} `}
                  <span className="whitespace-nowrap">
                    {item.reviewer.name && "· "}
                    <RelativeTime date={item.createdAt} />
                  </span>
                </span>
              </FeedbackLinkCard>
            </li>
          ))}
        </FeedbackLinkList>
      )}
      {shown.length < matching.length && (
        <Button
          variant="outline"
          size="sm"
          className="self-center"
          onClick={() =>
            setList((current) => ({ ...current, isExpanded: true }))
          }
        >
          Show all {matching.length}
        </Button>
      )}
    </>
  );
}

function getEmptyMessage(
  total: number,
  search: string,
  filter: CommentFilter | null,
) {
  if (total === 0) return "No comments yet.";
  if (search.trim()) return "No comments match this search.";
  return getEmptyFilterMessage(filter);
}
