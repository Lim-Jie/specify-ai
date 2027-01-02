import { Skeleton } from "@workspace/ui/components/skeleton";
import type { ReactNode } from "react";

type UsageHeadingProps = {
  /** Undefined while it loads. */
  name: string | undefined;
  description: string;
  /** What chooses or changes the figures below. */
  actions?: ReactNode;
};

/** Whose usage follows: the page has that of a Project and of the Organization. */
export function UsageHeading({
  name,
  description,
  actions,
}: UsageHeadingProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="flex min-w-0 flex-col gap-1">
        {name === undefined ? (
          <Skeleton className="h-6.5 w-40" />
        ) : (
          <h2 className="text-xl font-semibold break-words">{name}</h2>
        )}
        <p className="text-base text-muted-foreground">{description}</p>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
      )}
    </div>
  );
}
