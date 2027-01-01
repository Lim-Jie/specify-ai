"use client";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible";
import { ChevronRight } from "lucide-react";
import {
  getElementContext,
  type getFeedbackDetailSections,
} from "../../_helpers/feedback-detail";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { CopyFeedbackMarkdown } from "./copy-feedback-markdown.client";
import { ElementCopyButton } from "./element-copy-button.client";
import { FeedbackDetails } from "./feedback-details";
import { TrackersSection } from "./trackers-section.client";
import { ViewDiagnosticsDialog } from "./view-diagnostics-dialog.client";

type FeedbackMoreInfoProps = {
  feedback: ListFeedbackOutput[number];
  sections: ReturnType<typeof getFeedbackDetailSections>;
  projectId: string;
};

// At the foot of the panel, the details would open out of sight.
function scrollToMoreInfo(details: HTMLDivElement | null) {
  details
    ?.closest("[data-slot=collapsible]")
    ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

/**
 * The rest of what is known about a Feedback on a narrow screen, which has no
 * room for tabs. Closed until someone asks.
 */
export function FeedbackMoreInfo({
  feedback,
  sections,
  projectId,
}: FeedbackMoreInfoProps) {
  const element = getElementContext(feedback);

  return (
    <Collapsible className="min-w-0 border-t">
      <h3>
        <CollapsibleTrigger className="group flex w-full items-center gap-2 px-5 py-4 text-left text-base font-medium transition-colors hover:bg-accent/60">
          <ChevronRight
            className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-90"
            aria-hidden
          />
          More info
        </CollapsibleTrigger>
      </h3>
      <CollapsibleContent>
        <div
          ref={scrollToMoreInfo}
          className="flex flex-col gap-6 px-5 pt-1 pb-6"
        >
          <div className="flex flex-wrap gap-2">
            <CopyFeedbackMarkdown
              projectId={projectId}
              feedbackId={feedback.id}
            />
            {sections.diagnostics && (
              <ViewDiagnosticsDialog
                projectId={projectId}
                feedbackId={feedback.id}
              />
            )}
            {sections.elementContext && element.hasContext && (
              <ElementCopyButton element={element} />
            )}
          </div>
          <FeedbackDetails feedback={feedback} sections={sections}>
            <TrackersSection feedback={feedback} projectId={projectId} />
          </FeedbackDetails>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
