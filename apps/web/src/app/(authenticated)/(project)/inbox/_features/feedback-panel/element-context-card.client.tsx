"use client";

import { CopyButton } from "@workspace/ui/components/copy-button";
import { Code2, SquareDashed } from "lucide-react";
import {
  type ElementContext,
  formatAreaSize,
  formatElementForCopy,
} from "../../_helpers/feedback-detail";

type ElementContextCardProps = {
  element: ElementContext;
};

/** What was selected, in one line. Copy takes the rest: tree, file, selector. */
export function ElementContextCard({ element }: ElementContextCardProps) {
  const { area, description } = element;
  const component = element.components.at(-1);
  const details = formatElementForCopy(element);
  const Icon = area ? SquareDashed : Code2;

  return (
    <div className="flex items-center gap-2 rounded-lg border py-1.5 pr-1.5 pl-3 text-sm">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="sr-only">Selected element</span>
      <p className="min-w-0 flex-1 truncate" title={details}>
        {area && (
          <span className="mr-2 font-medium tabular-nums">
            Area {formatAreaSize(area)}
          </span>
        )}
        {component && <span className="mr-2 font-medium">{component}</span>}
        <span className="text-muted-foreground">
          {description ?? (component ? null : element.sourceFile)}
        </span>
      </p>
      <CopyButton
        content={details}
        variant="secondary"
        size="sm"
        className="h-7 shrink-0 text-xs"
      >
        Copy
      </CopyButton>
    </div>
  );
}
