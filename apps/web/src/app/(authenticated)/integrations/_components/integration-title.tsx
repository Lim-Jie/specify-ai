import type { ReactNode } from "react";

type IntegrationTitleProps = {
  icon: ReactNode;
  children: ReactNode;
};

/** The mark of a service beside its name. */
export function IntegrationTitle({ icon, children }: IntegrationTitleProps) {
  return (
    <span className="flex items-center gap-2.5 [&>svg]:size-5 [&>svg]:shrink-0">
      {icon}
      <span>{children}</span>
    </span>
  );
}
