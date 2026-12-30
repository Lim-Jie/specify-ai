import { Skeleton } from "@workspace/ui/components/skeleton";
import { CONSOLE_GRID } from "../_components/console-grid";

export function ConsoleSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <AssistantStatusSkeleton />
      <ProjectsSkeleton />
    </div>
  );
}

// As tall as the card itself, so the projects stay where they are.
export function AssistantStatusSkeleton() {
  return (
    <div className={CONSOLE_GRID}>
      <Skeleton className="h-26 w-full rounded-[0.75rem]" />
    </div>
  );
}

export function ProjectsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className={CONSOLE_GRID}>
        {[0, 1, 2].map((card) => (
          <Skeleton key={card} className="h-32 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
