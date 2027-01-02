import { Skeleton } from "@workspace/ui/components/skeleton";
import { UsageHeading } from "./usage-heading";

type UsageSkeletonProps = {
  /** Of the Organization, which is known before its usage. */
  name: string | undefined;
  description: string;
};

export function UsageSkeleton({ name, description }: UsageSkeletonProps) {
  return (
    <>
      <UsageHeading
        name={name}
        description={description}
        actions={
          <>
            <Skeleton className="h-10 w-52" />
            <Skeleton className="h-10 w-28" />
            <Skeleton className="h-10 w-30" />
          </>
        }
      />
      <UsageOverviewSkeleton />
    </>
  );
}

/** The figures, the chart and a table, while a billing month loads. */
export function UsageOverviewSkeleton() {
  return (
    <>
      <Skeleton className="h-63 w-full rounded-xl sm:h-29" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-68 w-full rounded-xl" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-6 w-20" />
        <Skeleton className="h-47 w-full rounded-xl" />
      </div>
    </>
  );
}
