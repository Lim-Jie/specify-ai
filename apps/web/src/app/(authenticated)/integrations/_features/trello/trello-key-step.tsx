import type { ReactNode } from "react";

type TrelloKeyStepProps = {
  number: number;
  title: string;
  children: ReactNode;
};

export function TrelloKeyStep({ number, title, children }: TrelloKeyStepProps) {
  return (
    <li className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 gap-y-2">
      <span
        aria-hidden
        className="flex size-6 items-center justify-center rounded-full border text-xs font-medium tabular-nums"
      >
        {number}
      </span>
      <span className="self-center text-sm font-medium">{title}</span>
      <div className="col-start-2 flex flex-col gap-3 text-sm text-muted-foreground">
        {children}
      </div>
    </li>
  );
}
