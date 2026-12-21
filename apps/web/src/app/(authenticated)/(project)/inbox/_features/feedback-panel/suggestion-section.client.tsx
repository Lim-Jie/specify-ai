"use client";

import { SUGGESTION_NOTICE } from "@/app/_domains/feedback/_helpers/format-suggested-changes";
import type { SuggestedChange } from "@/app/_domains/feedback/_helpers/suggested-changes";
import { SuggestedChip } from "@/app/_domains/feedback/_components/suggested-chip";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip";
import { ImageOff } from "lucide-react";
import { ScreenshotDialog } from "./screenshot-dialog.client";
import { SuggestedChangesTable } from "./suggested-changes-table";

type SuggestionSectionProps = {
  changes: SuggestedChange[];
  beforeUrl: string | null;
  afterUrl: string | null;
};

/** Takes the place of the Screenshot on a Feedback with suggested changes. */
export function SuggestionSection({
  changes,
  beforeUrl,
  afterUrl,
}: SuggestionSectionProps) {
  return (
    <section className="flex flex-col gap-3" aria-label="Suggested changes">
      <Tooltip>
        <TooltipTrigger className="w-fit rounded-full">
          <SuggestedChip />
        </TooltipTrigger>
        <TooltipContent>{SUGGESTION_NOTICE}</TooltipContent>
      </Tooltip>
      <div className="grid gap-3 sm:grid-cols-2">
        <SuggestionPicture
          label="Before"
          src={beforeUrl}
          alt="Page before the suggested changes"
        />
        <SuggestionPicture
          label="After"
          src={afterUrl}
          alt="Page with the suggested changes"
        />
      </div>
      <SuggestedChangesTable changes={changes} />
    </section>
  );
}

type SuggestionPictureProps = {
  label: string;
  src: string | null;
  alt: string;
};

function SuggestionPicture({ label, src, alt }: SuggestionPictureProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <h4 className="text-xs font-medium text-muted-foreground uppercase">
        {label}
      </h4>
      {src ? (
        <ScreenshotDialog src={src} alt={alt} overlay={null} />
      ) : (
        <div className="flex flex-1 items-center justify-center gap-2 rounded-md border border-dashed py-6 text-xs text-muted-foreground">
          <ImageOff className="size-4 opacity-50" />
          No picture captured
        </div>
      )}
    </div>
  );
}
