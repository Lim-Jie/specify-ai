"use client";

import {
  getElementContext,
  type getFeedbackDetailSections,
} from "../../_helpers/feedback-detail";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { ElementCopyButton } from "./element-copy-button.client";
import { FeedbackDetails } from "./feedback-details";
import { FeedbackDiagnostics } from "./feedback-diagnostics.client";
import { InfoBlock } from "./info-block";

type FeedbackDetailsTabProps = {
  feedback: ListFeedbackOutput[number];
  sections: ReturnType<typeof getFeedbackDetailSections>;
  projectId: string;
};

/** The details of a Feedback on a wide screen, its diagnostics among them. */
export function FeedbackDetailsTab({
  feedback,
  sections,
  projectId,
}: FeedbackDetailsTabProps) {
  const element = getElementContext(feedback);

  return (
    <>
      <FeedbackDetails feedback={feedback} sections={sections}>
        {sections.elementContext && element.hasContext && (
          <InfoBlock label={element.area ? "Area" : "Element"}>
            <ElementCopyButton element={element} />
          </InfoBlock>
        )}
      </FeedbackDetails>
      {sections.diagnostics && (
        <InfoBlock label="Diagnostics">
          <FeedbackDiagnostics projectId={projectId} feedbackId={feedback.id} />
        </InfoBlock>
      )}
    </>
  );
}
