"use client";

import { RelativeTime } from "@/app/_components/relative-time.client";
import { FeedbackLinkCard } from "@/app/_domains/feedback/_components/feedback-link-card";
import { matchesFeedbackSearch } from "@/app/_domains/feedback/_helpers/matches-feedback-search";
import { FeedbackLinkIcons } from "@/app/_domains/feedback/feedback-links/feedback-link-icons.client";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@workspace/ui/components/input-group";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Search } from "lucide-react";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { useRef, useState } from "react";
import { FeedbackDetailPanel } from "../../inbox/_features/feedback-panel/feedback-detail-panel.client";
import { ColumnSelectCheckbox } from "../../inbox/_features/kanban/column-select-checkbox.client";
import type { ListFeedbackOutput } from "../../inbox/_services/list-feedback";
import {
  COMMENT_FILTERS,
  type CommentFilter,
  getEmptyFilterMessage,
  getFilterStatuses,
} from "../_helpers/comment-filter";
import {
  type CommentListState,
  getShownComments,
  toggleAllComments,
  toggleComment,
  unselectHidden,
} from "../_helpers/comment-list-state";
import { SelectedComments } from "./bulk-status/selected-comments.client";
import { FeedbackStatusFilter } from "./feedback-status-filter.client";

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
    <section className="flex flex-col gap-3">
      {matchQueryStatus(feedbackQuery, {
        Loading: (
          <>
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </>
        ),
        Errored: (error) => (
          <p className="py-8 text-center text-sm text-destructive">
            {getErrorMessage(error)}
          </p>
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

type FeedbackListProps = {
  projectId: string;
  feedback: ListFeedbackOutput;
  onOpen: (feedbackId: string) => void;
};

function FeedbackList({ projectId, feedback, onOpen }: FeedbackListProps) {
  const [filter, setFilter] = useQueryState(
    "status",
    parseAsStringLiteral(COMMENT_FILTERS),
  );
  const [search, setSearch] = useQueryState("q", parseAsString.withDefault(""));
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
  const matchingIds = matching.map((item) => item.id);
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
          className="rounded-sm text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Comments{" "}
          <span className="text-muted-foreground tabular-nums">
            {feedback.length}
          </span>
        </h2>
        {feedback.length > 0 && (
          <InputGroup className="w-full sm:w-[240px]">
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              value={search}
              onChange={(event) => void setSearch(event.target.value || null)}
              placeholder="Search by ID or comment"
              aria-label="Search by ID or comment"
            />
          </InputGroup>
        )}
      </div>
      {feedback.length > 0 && (
        <FeedbackStatusFilter
          // After the search, so a badge says how many it would show.
          feedback={found}
          value={filter}
          onChange={(next) => void setFilter(next)}
        >
          <label className="-my-2 mr-2 flex h-10 items-center gap-2 text-sm">
            <ColumnSelectCheckbox
              columnTitle="comments"
              itemIds={matchingIds}
              selectedIds={selectedIds}
              onToggle={() =>
                setList((current) => toggleAllComments(current, matchingIds))
              }
            />
            Select all
          </label>
        </FeedbackStatusFilter>
      )}
      <SelectedComments
        projectId={projectId}
        selected={shown.filter((item) => selectedIds.has(item.id))}
        onClear={() =>
          setList((current) => ({ ...current, selectedIds: new Set() }))
        }
        returnFocusRef={headingRef}
      />
      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
          {getEmptyMessage(feedback.length, search, filter)}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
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
                <span>
                  {item.reviewer.name} · <RelativeTime date={item.createdAt} />
                </span>
              </FeedbackLinkCard>
            </li>
          ))}
        </ul>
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
