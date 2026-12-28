"use client";

import { getFeedbackPhaseAppearance } from "@/app/_domains/feedback/_components/feedback-phase-appearance";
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

  return (
    <ol className="flex">
      {counts.map(({ phase, count }, index) => {
        const next = counts[index + 1];
        const pressed = getPhasePressedState(filter, phase);
        return (
          <li key={phase} className="relative flex-1 last:flex-none">
            {next && <Tube from={phase} to={next.phase} />}
            <PhaseNode
              phase={phase}
              count={count}
              pressed={pressed}
              onClick={() => setFilter(pressed === true ? null : phase)}
            />
          </li>
        );
      })}
    </ol>
  );
}

type TubeProps = {
  from: FeedbackPhase;
  to: FeedbackPhase;
};

/** Joins a circle to the next one, whose colour starts just before it. */
function Tube({ from, to }: TubeProps) {
  return (
    <div
      aria-hidden
      // Far enough under both circles to meet them at full thickness.
      className="absolute top-3.75 -right-5 left-11 flex h-2.5 overflow-hidden rounded-full sm:-right-9 sm:left-15"
    >
      <span
        className={cn("flex-1", getFeedbackPhaseAppearance(from).fillClassName)}
      />
      <span
        className={cn(
          "w-1/3 max-w-10.5",
          getFeedbackPhaseAppearance(to).fillClassName,
        )}
      />
    </div>
  );
}

type PhaseNodeProps = {
  phase: FeedbackPhase;
  count: number;
  pressed: boolean | "mixed";
  onClick: () => void;
};

function PhaseNode({ phase, count, pressed, onClick }: PhaseNodeProps) {
  const { fillClassName, onFillClassName } = getFeedbackPhaseAppearance(phase);
  const label = getFeedbackPhaseLabel(phase);

  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={`${label}: ${count.toLocaleString("en-US")} ${count === 1 ? "comment" : "comments"}`}
      onClick={onClick}
      className="group relative flex w-16 cursor-pointer flex-col items-center gap-2 outline-none sm:w-24"
    >
      <span
        className={cn(
          "flex size-10 items-center justify-center rounded-full text-xs font-semibold tabular-nums ring-offset-2 ring-offset-card outline-offset-4 outline-ring transition-transform group-hover:scale-105 group-focus-visible:outline-2 motion-reduce:transform-none",
          fillClassName,
          onFillClassName,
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
