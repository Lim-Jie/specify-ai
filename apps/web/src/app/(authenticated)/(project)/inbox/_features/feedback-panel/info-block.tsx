import type { ReactNode } from "react";

type InfoBlockProps = {
  label: string;
  children: ReactNode;
};

/** One thing known about a Feedback, under its name. */
export function InfoBlock({ label, children }: InfoBlockProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <h4 className="text-xs font-medium text-muted-foreground uppercase">
        {label}
      </h4>
      <div className="min-w-0 text-sm">{children}</div>
    </div>
  );
}
