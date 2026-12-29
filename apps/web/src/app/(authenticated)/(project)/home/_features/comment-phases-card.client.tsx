"use client";

import { getFeedbackPhaseAppearance } from "@/app/_domains/feedback/_components/feedback-phase-appearance";
import {
  countByPhase,
  getFeedbackPhaseLabel,
  type PhaseCount,
} from "@/app/_domains/feedback/_helpers/feedback-phase";
import { matchesFeedbackSearch } from "@/app/_domains/feedback/_helpers/matches-feedback-search";
import type { FeedbackPhase } from "@/app/_domains/feedback/_types/feedback-phase";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";
import type { ListFeedbackOutput } from "../../inbox/_services/list-feedback";
import { getPhasePressedState } from "../_helpers/comment-filter";
import { formatShortCount } from "../_helpers/format-short-count";
import {
  describePhaseShare,
  getPhaseSteps,
  getTotalCount,
} from "../_helpers/phase-share";
import { useCommentFilter } from "./use-comment-filter";

type CommentPhasesCardProps = {
  projectId: string;
};

/** Where the comments stand. A press on a phase filters the list below. */
export function CommentPhasesCard({ projectId }: CommentPhasesCardProps) {
  const trpc = useTRPC();
  const feedbackQuery = useQuery(
    trpc.authenticated.projects.feedback.list.queryOptions({ projectId }),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Comment phases</CardTitle>
        <CardDescription>
          Every comment moves through these four phases in order.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {matchQueryStatus(feedbackQuery, {
          Loading: <Skeleton className="h-17 w-full" />,
          Errored: (error) => (
            <p className="text-sm text-destructive">{getErrorMessage(error)}</p>
          ),
          Empty: <PhaseStepper feedback={[]} />,
          Success: ({ data }) => <PhaseStepper feedback={data} />,
        })}
      </CardContent>
    </Card>
  );
}

type PhaseStepperProps = {
  feedback: ListFeedbackOutput;
};

function PhaseStepper({ feedback }: PhaseStepperProps) {
  const { filter, setFilter, search } = useCommentFilter();
  // After the search, so a phase says how many the list shows for it.
  const counts = countByPhase(
    feedback.filter((item) => matchesFeedbackSearch(item, search)),
  );
  const total = getTotalCount(counts);
  const totalName = search.trim() ? "the comments found" : "all comments";

  return (
    <div className="relative">
      <PhaseTrack counts={counts} />
      <ol className="relative flex">
        {getPhaseSteps(counts).map(({ phase, count, fillPhase }) => {
          const pressed = getPhasePressedState(filter, phase);
          return (
            <li key={phase} className="flex-1 last:flex-none">
              <PhaseNode
                phase={phase}
                count={count}
                description={describePhaseShare(count, total, totalName)}
                fillPhase={fillPhase}
                pressed={pressed}
                onClick={() => setFilter(pressed === true ? null : phase)}
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

type PhaseTrackProps = {
  counts: PhaseCount[];
};

/** Behind the circles, filled by each phase in proportion to its comments. */
function PhaseTrack({ counts }: PhaseTrackProps) {
  return (
    <div
      aria-hidden
      // From the outer edge of the first circle to that of the last one. Its
      // rounded ends stay under them.
      className="absolute inset-x-3 top-3.75 flex h-2.5 overflow-hidden rounded-full bg-border sm:inset-x-7"
    >
      {counts.map(({ phase, count }) => (
        <span
          key={phase}
          className={cn(
            "basis-0",
            getFeedbackPhaseAppearance(phase).fillClassName,
          )}
          style={{ flexGrow: count }}
        />
      ))}
    </div>
  );
}

type PhaseNodeProps = {
  phase: FeedbackPhase;
  count: number;
  description: string;
  /** The phase whose colour the circle stands on. Null without comments. */
  fillPhase: FeedbackPhase | null;
  pressed: boolean | "mixed";
  onClick: () => void;
};

function PhaseNode({
  phase,
  count,
  description,
  fillPhase,
  pressed,
  onClick,
}: PhaseNodeProps) {
  const fill = fillPhase && getFeedbackPhaseAppearance(fillPhase);
  const label = getFeedbackPhaseLabel(phase);

  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={`${label}: ${description}`}
      onClick={onClick}
      className="group relative flex w-16 cursor-pointer flex-col items-center gap-2 outline-none sm:w-24"
    >
      <span
        className={cn(
          "flex size-10 items-center justify-center rounded-full text-xs font-semibold tabular-nums ring-offset-2 ring-offset-card outline-offset-4 outline-ring transition-transform group-hover:scale-105 group-focus-visible:outline-2 motion-reduce:transform-none",
          fill
            ? [fill.fillClassName, fill.onFillClassName]
            : "bg-border text-foreground",
          pressed && "ring-2 ring-foreground",
          // One status of the phase is shown, not all of it.
          pressed === "mixed" && "ring-muted-foreground",
        )}
      >
        {formatShortCount(count)}
      </span>
      <span className="text-xs font-medium whitespace-nowrap sm:text-sm">
        {label}
      </span>
    </button>
  );
}
