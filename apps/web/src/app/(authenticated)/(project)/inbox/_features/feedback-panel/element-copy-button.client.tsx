"use client";

import { CopyButton } from "@workspace/ui/components/copy-button";
import { Code2, SquareDashed } from "lucide-react";
import {
  type ElementContext,
  formatElementForCopy,
} from "../../_helpers/feedback-detail";

type ElementCopyButtonProps = {
  element: ElementContext;
};

/** Copies what was selected: tree, file and selector, for a coding agent. */
export function ElementCopyButton({ element }: ElementCopyButtonProps) {
  const details = formatElementForCopy(element);

  return (
    <CopyButton
      content={details}
      icon={element.area ? SquareDashed : Code2}
      variant="outline"
      size="sm"
      className="h-7 text-xs"
      title={details}
    >
      {element.area ? "Copy area" : "Copy element"}
    </CopyButton>
  );
}
