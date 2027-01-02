import { TextWithColors } from "@/app/_domains/feedback/_components/text-with-colors";
import { SUGGESTION_NOTICE } from "@/app/_domains/feedback/_helpers/format-suggested-changes";
import { format } from "date-fns";
import type { ReactNode } from "react";
import {
  formatEnvironment,
  type getFeedbackDetailSections,
} from "../../_helpers/feedback-detail";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { CustomMetadataSection } from "./custom-metadata-section.client";
import { InfoBlock } from "./info-block";
import { SuggestedChangesTable } from "./suggested-changes-table";

type FeedbackDetailsProps = {
  feedback: ListFeedbackOutput[number];
  sections: ReturnType<typeof getFeedbackDetailSections>;
  /** One more block, before the custom metadata. */
  children?: ReactNode;
};

/** What is known about a Feedback and seldom needed. */
export function FeedbackDetails({
  feedback,
  sections,
  children,
}: FeedbackDetailsProps) {
  const environment = formatEnvironment(feedback);

  return (
    <>
      {feedback.originalRequest && (
        <InfoBlock label="In their own words">
          <blockquote className="border-l-2 pl-3 break-words whitespace-pre-wrap">
            <TextWithColors text={feedback.originalRequest} />
          </blockquote>
        </InfoBlock>
      )}

      <div className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2">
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
              <p className="text-sm text-muted-foreground">
                {environment.details}
              </p>
            )}
          </InfoBlock>
        )}
        {!feedback.suggestedChanges && !feedback.screenshotUrl && (
          <InfoBlock label="Screenshot">Not captured</InfoBlock>
        )}
        {children}
        {sections.customMetadata && (
          <CustomMetadataSection customMetadata={feedback.customMetadata} />
        )}
      </div>

      {feedback.suggestedChanges && (
        <InfoBlock
          label={`Suggested changes (${feedback.suggestedChanges.length})`}
        >
          <p className="mb-3 text-muted-foreground">{SUGGESTION_NOTICE}</p>
          <SuggestedChangesTable changes={feedback.suggestedChanges} />
        </InfoBlock>
      )}
    </>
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
