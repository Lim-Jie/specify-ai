import { cn } from "@workspace/ui/lib/utils";

type DashboardPageHeaderProps = {
  title: string;
  /** One sentence, only when the title does not already say it. */
  description?: React.ReactNode;
  /** The main action of the page. At most one of them is filled. */
  actions?: React.ReactNode;
  className?: string;
};

/** The one `h1` of a page, with its main action on the right. */
export function DashboardPageHeader({
  title,
  description,
  actions,
  className,
}: DashboardPageHeaderProps) {
  return (
    <div
      className={cn(
        "mb-7 flex min-h-10 flex-col justify-between gap-4 sm:flex-row sm:items-start",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="text-2xl font-semibold text-balance break-words md:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="max-w-2xl text-base text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {actions}
        </div>
      )}
    </div>
  );
}
