import { Skeleton } from "@workspace/ui/components/skeleton";

const ROWS = 12;

/** The search field and the four filters, until the Project is known. */
export function TicketsToolbarSkeleton() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Skeleton className="h-10 w-full sm:w-64" />
      <Skeleton className="h-10 w-25" />
      <Skeleton className="h-10 w-28" />
      <Skeleton className="h-10 w-22" />
      <Skeleton className="h-10 w-28" />
    </div>
  );
}

export function TicketsSkeleton() {
  return (
    <div className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
      {Array.from({ length: ROWS }).map((_, index) => (
        <div key={index} className="flex h-12 items-center gap-6 px-5">
          <Skeleton className="size-4 shrink-0" />
          <Skeleton className="h-4 w-14 shrink-0" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-20 shrink-0" />
          <Skeleton className="hidden h-4 w-28 shrink-0 sm:block" />
          <Skeleton className="hidden h-4 w-28 shrink-0 md:block" />
          <Skeleton className="hidden h-4 w-20 shrink-0 md:block" />
        </div>
      ))}
    </div>
  );
}
