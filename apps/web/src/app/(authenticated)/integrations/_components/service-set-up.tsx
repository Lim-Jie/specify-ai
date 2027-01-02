import type { ReactNode } from "react";

/** What to do or to know on the left, where it is done on the right. */
const COLUMNS = "grid gap-x-10 gap-y-4 md:grid-cols-2";

type ServiceSetUpProps = {
  explanation: ReactNode;
  children: ReactNode;
};

/** One thing to fill in, beside what it takes. */
export function ServiceSetUp({ explanation, children }: ServiceSetUpProps) {
  return (
    <div className={COLUMNS}>
      <div className="flex min-w-0 flex-col gap-3 text-sm text-muted-foreground">
        {explanation}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </div>
  );
}

type ServiceStepProps = {
  number: number;
  title: string;
  explanation: ReactNode;
  /** Absent where the step is done at the service itself. */
  children?: ReactNode;
};

/** A step of a setup that has several. It stands in an `ol`. */
export function ServiceStep({
  number,
  title,
  explanation,
  children,
}: ServiceStepProps) {
  return (
    <li className={COLUMNS}>
      <div className="grid min-w-0 grid-cols-[1.75rem_minmax(0,1fr)] content-start gap-x-3 gap-y-1">
        <span
          aria-hidden
          className="flex size-7 items-center justify-center rounded-full border text-sm font-medium tabular-nums"
        >
          {number}
        </span>
        <h4 className="self-center text-base font-medium">{title}</h4>
        <div className="col-start-2 flex flex-col gap-2 text-sm text-muted-foreground">
          {explanation}
        </div>
      </div>
      {children && (
        <div className="flex min-w-0 flex-col gap-4 max-md:pl-10">
          {children}
        </div>
      )}
    </li>
  );
}
