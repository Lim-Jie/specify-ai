"use client";

import { TextWithColors } from "@/app/_domains/feedback/_components/text-with-colors";
import { SUGGESTION_NOTICE } from "@/app/_domains/feedback/_helpers/format-suggested-changes";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible";
import { format } from "date-fns";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import {
  formatEnvironment,
  getElementContext,
  type getFeedbackDetailSections,
} from "../../_helpers/feedback-detail";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { CopyFeedbackMarkdown } from "./copy-feedback-markdown.client";
import { CustomMetadataSection } from "./custom-metadata-section.client";
import { ElementCopyButton } from "./element-copy-button.client";
import { SuggestedChangesTable } from "./suggested-changes-table";
import { TrackersSection } from "./trackers-section.client";
import { useTrackerLinks } from "./use-tracker-links";
import { ViewDiagnosticsDialog } from "./view-diagnostics-dialog.client";

type FeedbackItem = ListFeedbackOutput[number];

type FeedbackMoreInfoProps = {
  feedback: FeedbackItem;
  sections: ReturnType<typeof getFeedbackDetailSections>;
  projectId: string;
  className?: string;
};

// At the foot of the panel, the details would open out of sight.
function scrollToMoreInfo(details: HTMLDivElement | null) {
  details
    ?.closest("[data-slot=collapsible]")
    ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

/** The rest of what is known about a Feedback. Closed until someone asks. */
export function FeedbackMoreInfo({
  feedback,
  sections,
  projectId,
  className,
}: FeedbackMoreInfoProps) {
  const trackerLinks = useTrackerLinks(projectId);
  const environment = formatEnvironment(feedback);
  const element = getElementContext(feedback);

  return (
    <Collapsible className={className}>
      <h3>
        <CollapsibleTrigger className="group flex w-full items-center gap-1.5 px-5 py-4 text-left text-sm font-medium hover:bg-muted/50">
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

          {feedback.originalRequest && (
            <InfoBlock label="In their own words">
              <blockquote className="border-l-2 pl-3 break-words whitespace-pre-wrap">
                <TextWithColors text={feedback.originalRequest} />
              </blockquote>
            </InfoBlock>
          )}

          <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
            <InfoBlock label="Reported">
              <FullTime date={feedback.createdAt} />
            </InfoBlock>
            <InfoBlock label="Updated">
              <FullTime date={feedback.updatedAt} />
            </InfoBlock>
            {sections.environment && (
              <InfoBlock label="Environment">
                <p>{environment.browser ?? "Unknown browser"}</p>
                {environment.details && (
                  <p className="text-xs text-muted-foreground">
                    {environment.details}
                  </p>
                )}
              </InfoBlock>
            )}
            {!feedback.suggestedChanges && !feedback.screenshotUrl && (
              <InfoBlock label="Screenshot">Not captured</InfoBlock>
            )}
            <TrackersSection
              feedbackId={feedback.id}
              projectId={projectId}
              {...trackerLinks}
              githubIssueLink={feedback.issueLink}
              linearIssueLink={feedback.linearIssueLink}
              jiraIssueLink={feedback.jiraIssueLink}
              trelloIssueLink={feedback.trelloIssueLink}
              links={feedback.links}
            />
            {sections.customMetadata && (
              <CustomMetadataSection customMetadata={feedback.customMetadata} />
            )}
          </div>

          {feedback.suggestedChanges && (
            <InfoBlock
              label={`Suggested changes (${feedback.suggestedChanges.length})`}
            >
              <p className="mb-2 text-muted-foreground">{SUGGESTION_NOTICE}</p>
              <SuggestedChangesTable changes={feedback.suggestedChanges} />
            </InfoBlock>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

type InfoBlockProps = {
  label: string;
  children: ReactNode;
};

function InfoBlock({ label, children }: InfoBlockProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <h4 className="text-xs font-medium text-muted-foreground uppercase">
        {label}
      </h4>
      <div className="min-w-0 text-sm">{children}</div>
    </div>
  );
}

type FullTimeProps = {
  date: Date | string;
};

function FullTime({ date }: FullTimeProps) {
  const time = new Date(date);
  return (
    <time dateTime={time.toISOString()}>
      {format(time, "MMM d, yyyy, h:mm a")}
    </time>
  );
}
