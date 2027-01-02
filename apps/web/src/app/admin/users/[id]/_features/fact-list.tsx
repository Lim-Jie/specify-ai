import type { ReactNode } from "react";

type FactListProps = {
  facts: { label: string; value: ReactNode }[];
};

export function FactList({ facts }: FactListProps) {
  return (
    <dl className="flex flex-col divide-y border-y px-6 text-base">
      {facts.map(({ label, value }) => (
        <div
          key={label}
          className="flex min-h-12 flex-wrap items-center gap-x-6 gap-y-1 py-2"
        >
          <dt className="w-24 shrink-0 text-muted-foreground sm:w-40">
            {label}
          </dt>
          <dd className="min-w-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
