import { Skeleton } from "@workspace/ui/components/skeleton";

export function TranscriptSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-10 w-1/2 rounded-2xl" />
      <Skeleton className="h-10 w-1/3 self-end rounded-2xl" />
      <Skeleton className="h-16 w-2/3 rounded-2xl" />
    </div>
  );
}
