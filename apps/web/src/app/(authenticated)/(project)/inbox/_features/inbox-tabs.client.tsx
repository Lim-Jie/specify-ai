"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import * as React from "react";
import {
  BOARD_SORTS,
  DEFAULT_BOARD_SORT,
} from "../_helpers/board-column-order";
import { BOARD_REQUEST_TYPES } from "../_helpers/board-request-type";
import { listBoardReviewers } from "../_helpers/board-reviewers";
import {
  parseBoardSource,
  serializeBoardSource,
} from "../_helpers/board-source";
import { ArchiveTab } from "./archive/archive-tab.client";
import { FeedbackDetailPanel } from "./feedback-panel/feedback-detail-panel.client";
import { FeedbackFilters } from "./filters/feedback-filters.client";
import { KanbanBoard } from "./kanban/kanban-board.client";
import { KanbanSkeleton } from "./kanban/kanban-skeleton";

type InboxTabsProps = {
  projectId: string;
};

export function InboxTabs({ projectId }: InboxTabsProps) {
  const trpc = useTRPC();

  const [view, setView] = useQueryState(
    "view",
    parseAsString.withDefault("board"),
  );
  const [sourceParam, setSourceParam] = useQueryState("source");
  const source = React.useMemo(
    () => parseBoardSource(sourceParam),
    [sourceParam],
  );
  const [requestType, setRequestType] = useQueryState(
    "type",
    parseAsStringLiteral(BOARD_REQUEST_TYPES),
  );
  const [reviewerId, setReviewerId] = useQueryState("user");
  const [search, setSearch] = useQueryState("q", parseAsString.withDefault(""));
  const [sort, setSort] = useQueryState(
    "sort",
    parseAsStringLiteral(BOARD_SORTS).withDefault(DEFAULT_BOARD_SORT),
  );
  const [selectedFeedbackId, setSelectedFeedbackId] =
    useQueryState("feedbackId");

  const feedbackQuery = useQuery(
    trpc.authenticated.projects.feedback.list.queryOptions({ projectId }),
  );

  const selectedFeedback = React.useMemo(
    () => feedbackQuery.data?.find((f) => f.id === selectedFeedbackId) ?? null,
    [feedbackQuery.data, selectedFeedbackId],
  );

  const reviewers = React.useMemo(
    () => feedbackQuery.data && listBoardReviewers(feedbackQuery.data),
    [feedbackQuery.data],
  );

  return (
    <div className="flex flex-col gap-4">
      <Tabs value={view} onValueChange={setView}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="board">Board</TabsTrigger>
            <TabsTrigger value="archive">Archive</TabsTrigger>
          </TabsList>

          {view === "board" && (
            <FeedbackFilters
              projectId={projectId}
              source={source}
              onSourceChange={(next) =>
                void setSourceParam(serializeBoardSource(next))
              }
              requestType={requestType}
              onRequestTypeChange={(next) => void setRequestType(next)}
              reviewers={reviewers}
              reviewerId={reviewerId}
              onReviewerChange={(next) => void setReviewerId(next)}
              search={search}
              onSearchChange={(next) => void setSearch(next || null)}
              sort={sort}
              onSortChange={setSort}
            />
          )}
        </div>

        <TabsContent value="board" className="mt-4">
          {matchQueryStatus(feedbackQuery, {
            Loading: <KanbanSkeleton />,
            Errored: (error) => (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>Failed to load feedback</EmptyTitle>
                  <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ),
            Empty: (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>No feedback yet</EmptyTitle>
                  <EmptyDescription>
                    Feedback submitted by your users will appear here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ),
            Success: ({ data: feedback }) => (
              <KanbanBoard
                feedback={feedback}
                source={source}
                requestType={requestType}
                reviewerId={reviewerId}
                search={search}
                sort={sort}
                onSelectFeedback={(id) => setSelectedFeedbackId(id)}
              />
            ),
          })}
        </TabsContent>

        <TabsContent value="archive" className="mt-4">
          <ArchiveTab projectId={projectId} />
        </TabsContent>
      </Tabs>

      <FeedbackDetailPanel
        feedback={selectedFeedback}
        open={!!selectedFeedbackId}
        onOpenChange={(open) => {
          if (!open) void setSelectedFeedbackId(null);
        }}
        projectId={projectId}
      />
    </div>
  );
}
