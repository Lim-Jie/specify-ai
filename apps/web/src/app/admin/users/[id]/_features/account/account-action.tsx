import type { ReactNode } from "react";

type AccountActionProps = {
  /** What the button does. */
  children: ReactNode;
  action: ReactNode;
};

export function AccountAction({ children, action }: AccountActionProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0">
      <p className="text-base">{children}</p>
      {action}
    </div>
  );
}
