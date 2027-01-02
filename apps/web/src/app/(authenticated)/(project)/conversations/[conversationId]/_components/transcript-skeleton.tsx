import { Skeleton } from "@workspace/ui/components/skeleton";

export function TranscriptSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      <Skeleton className="h-12 w-1/2 rounded-xl" />
      <Skeleton className="h-12 w-1/3 self-end rounded-xl" />
      <Skeleton className="h-20 w-2/3 rounded-xl" />
      <Skeleton className="h-12 w-2/5 self-end rounded-xl" />
      <Skeleton className="h-16 w-1/2 rounded-xl" />
    </div>
  );
}
