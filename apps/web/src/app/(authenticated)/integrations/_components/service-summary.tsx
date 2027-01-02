import type { ReactNode } from "react";

type ServiceSummaryProps = {
  /** The picture of the connected account. */
  media?: ReactNode;
  /** The account, workspace or site that is connected. */
  name: ReactNode;
  /** Who connected it, when and how. */
  description: ReactNode;
  /** What can be done with the connection. */
  actions?: ReactNode;
};

/** What a service is connected to, with its actions on the right. */
export function ServiceSummary({
  media,
  name,
  description,
  actions,
}: ServiceSummaryProps) {
  return (
    <div className="flex flex-col gap-x-8 gap-y-4 md:flex-row md:items-start md:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        {media}
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-base font-medium break-words">{name}</span>
          <span className="text-sm break-words text-muted-foreground">
            {description}
          </span>
        </div>
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {actions}
        </div>
      )}
    </div>
  );
}
