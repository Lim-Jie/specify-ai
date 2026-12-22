"use client";

import type { SuggestedChange } from "@/app/_domains/feedback/_helpers/suggested-changes";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible";
import { ChevronRight } from "lucide-react";
import { SuggestedChangesTable } from "./suggested-changes-table";

type SuggestedChangesProps = {
  changes: SuggestedChange[];
};

/** Each change, property by property. Closed: the pictures show the result. */
export function SuggestedChanges({ changes }: SuggestedChangesProps) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group flex items-center gap-1 text-xs font-medium text-muted-foreground uppercase hover:text-foreground">
        <ChevronRight
          className="size-3.5 transition-transform group-data-[state=open]:rotate-90"
          aria-hidden
        />
        Changes
        <span className="tabular-nums">{changes.length}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2">
        <SuggestedChangesTable changes={changes} />
      </CollapsibleContent>
    </Collapsible>
  );
}
