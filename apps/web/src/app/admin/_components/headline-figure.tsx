import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";
import { getDeltaTone } from "../_helpers/get-delta-tone";

type HeadlineFigureProps = {
  label: string;
  value: string;
  // Omitted for a plain count with no comparison period.
  delta?: { value: number; label: string; comparison: string };
  hint: string;
  children?: React.ReactNode;
};

export function HeadlineFigure({
  label,
  value,
  delta,
  hint,
  children,
}: HeadlineFigureProps) {
  return (
    <HeadlineFigureFrame label={label}>
      <div className="flex items-baseline gap-2.5">
        <span className="text-3xl font-semibold tabular-nums">{value}</span>
        {delta && (
          <span
            className={cn("text-sm font-medium", getDeltaTone(delta.value))}
            title={delta.comparison}
          >
            {delta.label}
          </span>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{hint}</p>
      {children}
    </HeadlineFigureFrame>
  );
}

type HeadlineFigureSkeletonProps = {
  label: string;
};

export function HeadlineFigureSkeleton({ label }: HeadlineFigureSkeletonProps) {
  return (
    <HeadlineFigureFrame label={label}>
      <Skeleton className="h-9 w-28" />
      <Skeleton className="h-5 w-36" />
    </HeadlineFigureFrame>
  );
}

type HeadlineFigureFrameProps = {
  label: string;
  children: React.ReactNode;
};

export function HeadlineFigureFrame({
  label,
  children,
}: HeadlineFigureFrameProps) {
  return (
    <div className="flex flex-1 basis-44 flex-col gap-1 bg-card p-6">
      <p className="text-sm text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}
