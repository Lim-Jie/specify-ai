import { Skeleton } from "@workspace/ui/components/skeleton";
import { CONSOLE_GRID } from "../_components/console-grid";

export function ConsoleSkeleton() {
  return (
    <div className="flex flex-col gap-12">
      <AssistantStatusSkeleton />
      <ProjectsSkeleton />
    </div>
  );
}

// As tall as the card itself, so the projects stay where they are.
export function AssistantStatusSkeleton() {
  return <Skeleton className="h-45 w-full rounded-xl md:h-24" />;
}

export function ProjectsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Skeleton className="h-6.5 w-28" />
        <Skeleton className="h-5.75 w-72 max-w-full" />
      </div>
      <div className={CONSOLE_GRID}>
        {[0, 1, 2].map((card) => (
          <Skeleton key={card} className="h-38.5 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
