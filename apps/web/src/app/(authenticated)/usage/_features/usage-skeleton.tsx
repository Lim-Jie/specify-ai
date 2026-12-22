import { Skeleton } from "@workspace/ui/components/skeleton";

export function UsageSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      <Skeleton className="h-9 w-56" />
      <UsageOverviewSkeleton />
    </div>
  );
}

/** The figures, the chart and a table, while a billing month loads. */
export function UsageOverviewSkeleton() {
  return (
    <>
      <div className="grid gap-6 border-y py-4 sm:grid-cols-3">
        {[0, 1, 2].map((cell) => (
          <div key={cell} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-28" />
          </div>
        ))}
      </div>
      <Skeleton className="h-56 w-full" />
      <div className="flex flex-col gap-2">
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} className="h-10 w-full" />
        ))}
      </div>
    </>
  );
}
