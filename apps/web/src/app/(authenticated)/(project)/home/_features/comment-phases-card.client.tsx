"use client";

import {
  countByPhase,
  getFeedbackPhaseLabel,
} from "@/app/_domains/feedback/_helpers/feedback-phase";
import { matchesFeedbackSearch } from "@/app/_domains/feedback/_helpers/matches-feedback-search";
import type { FeedbackPhase } from "@/app/_domains/feedback/_types/feedback-phase";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";
import type { ListFeedbackOutput } from "../../inbox/_services/list-feedback";
import { getPhasePressedState } from "../_helpers/comment-filter";
import { formatShortCount } from "../_helpers/format-short-count";
import {
  describePhaseShare,
  getPhaseProgress,
  getTotalCount,
} from "../_helpers/phase-share";
import { useCommentFilter } from "./use-comment-filter";

// The last column is as wide as its word on a phone, so the longer words
// before it stay apart.
const PHASE_COLUMNS =
  "grid grid-cols-[0.85fr_1.075fr_1.075fr_3.75rem] sm:grid-cols-4";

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
    <section className="flex flex-col gap-6 rounded-xl border bg-card p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Comment phases</h2>
      {matchQueryStatus(feedbackQuery, {
        Loading: <Skeleton className="h-21 w-full" />,
        Errored: (error) => (
          <p className="text-base text-destructive">{getErrorMessage(error)}</p>
        ),
        Empty: <PhaseStepper feedback={[]} />,
        Success: ({ data }) => <PhaseStepper feedback={data} />,
      })}
    </section>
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
    <div className="flex flex-col gap-2">
      <PhaseLine
        stepCount={counts.length}
        progress={getPhaseProgress(counts)}
      />
      <ol className={cn("-mb-2", PHASE_COLUMNS)}>
        {counts.map(({ phase, count }) => {
          const pressed = getPhasePressedState(filter, phase);
          return (
            <li key={phase} className="flex">
              <PhaseButton
                phase={phase}
                count={count}
                description={describePhaseShare(count, total, totalName)}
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

type PhaseLineProps = {
  stepCount: number;
  /** From 0 to 1. Null without comments. */
  progress: number | null;
};

/** A dot above each phase, joined by a line that fills as comments move on. */
function PhaseLine({ stepCount, progress }: PhaseLineProps) {
  const lastStep = stepCount - 1;
  const reached = progress === null ? null : progress * lastStep;

  return (
    <div aria-hidden className={PHASE_COLUMNS}>
      {Array.from({ length: stepCount }).map((_, step) => (
        <div key={step} className="relative flex h-2.5 items-center">
          {step < lastStep && (
            <div className="relative h-px w-full bg-border">
              <div
                className="absolute -top-px left-0 h-0.75 bg-primary"
                style={{
                  width: `${Math.min(Math.max((reached ?? 0) - step, 0), 1) * 100}%`,
                }}
              />
            </div>
          )}
          <span
            className={cn(
              "absolute left-0 size-2.5 rounded-full border",
              reached !== null && reached >= step
                ? "border-primary bg-primary"
                : "border-input bg-card",
            )}
          />
        </div>
      ))}
    </div>
  );
}

type PhaseButtonProps = {
  phase: FeedbackPhase;
  count: number;
  description: string;
  pressed: boolean | "mixed";
  onClick: () => void;
};

function PhaseButton({
  phase,
  count,
  description,
  pressed,
  onClick,
}: PhaseButtonProps) {
  const label = getFeedbackPhaseLabel(phase);

  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={`${label}: ${description}`}
      onClick={onClick}
      className={cn(
        // Its text stands under the dot, its edge around both.
        "-ml-1.5 flex min-w-0 flex-1 cursor-pointer flex-col items-start rounded-md px-1.5 py-2 text-left outline-ring transition-colors hover:bg-accent focus-visible:outline-2 sm:mr-3 sm:-ml-3 sm:px-3",
        pressed === true && "bg-accent",
      )}
    >
      <span className="text-2xl font-semibold tabular-nums">
        {formatShortCount(count)}
      </span>
      <span
        className={cn(
          "text-xs whitespace-nowrap sm:text-sm",
          // One status of the phase is shown, not all of it.
          pressed === false ? "text-muted-foreground" : "font-medium",
        )}
      >
        {label}
      </span>
    </button>
  );
}
