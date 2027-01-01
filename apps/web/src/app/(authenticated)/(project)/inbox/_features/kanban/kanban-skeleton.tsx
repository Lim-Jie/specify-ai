import { Skeleton } from "@workspace/ui/components/skeleton";
import { BOARD_COLUMNS } from "../../_helpers/board-columns";

/** The columns of the Task board, or the one a narrow screen shows. */
export function KanbanSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-10 w-full lg:hidden" />
      <div className="grid gap-4 lg:grid-cols-4">
        {BOARD_COLUMNS.map(({ id }, index) => (
          <div
            key={id}
            className={
              index === 0
                ? "flex flex-col gap-3"
                : "hidden flex-col gap-3 lg:flex"
            }
          >
            <Skeleton className="hidden h-6 w-32 lg:block" />
            <Skeleton className="h-64 w-full rounded-lg" />
            <Skeleton className="h-64 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}
