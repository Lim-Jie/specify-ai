import { InfoTip } from "@/app/_components/info-tip.client";
import type { ComponentProps } from "react";

type InfoTipInlineProps = ComponentProps<typeof InfoTip>;

/** An info tip that follows a sentence on its line. */
export function InfoTipInline({ label, children }: InfoTipInlineProps) {
  return (
    <span className="ml-1.5 inline-flex align-middle">
      <InfoTip label={label}>{children}</InfoTip>
    </span>
  );
}
