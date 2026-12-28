import { Skeleton } from "@workspace/ui/components/skeleton";

const ROWS = 12;

export function TicketsSkeleton() {
  return (
    <div className="flex flex-col gap-px overflow-hidden rounded-md border">
      {Array.from({ length: ROWS }).map((_, index) => (
        <div key={index} className="flex h-10 items-center gap-4 px-2">
          <Skeleton className="size-4 shrink-0" />
          <Skeleton className="h-4 w-14 shrink-0" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-5 w-20 shrink-0 rounded-full" />
          <Skeleton className="hidden h-4 w-28 shrink-0 sm:block" />
          <Skeleton className="hidden h-4 w-28 shrink-0 md:block" />
          <Skeleton className="hidden h-4 w-20 shrink-0 md:block" />
        </div>
      ))}
    </div>
  );
}
