"use client";

import { TextWithColors } from "@/app/_domains/feedback/_components/text-with-colors";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible";
import { ChevronRight } from "lucide-react";

type OriginalRequestProps = {
  text: string;
};

/** What the Reviewer said, word for word. Closed until someone asks. */
export function OriginalRequest({ text }: OriginalRequestProps) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group flex items-center gap-1 text-xs font-medium text-muted-foreground uppercase hover:text-foreground">
        <ChevronRight
          className="size-3.5 transition-transform group-data-[state=open]:rotate-90"
          aria-hidden
        />
        In their own words
      </CollapsibleTrigger>
      <CollapsibleContent>
        <blockquote className="mt-2 border-l-2 pl-3 text-sm whitespace-pre-wrap text-muted-foreground">
          <TextWithColors text={text} />
        </blockquote>
      </CollapsibleContent>
    </Collapsible>
  );
}
