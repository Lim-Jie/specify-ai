import { splitComment } from "@workspace/widget-core";

type FeedbackTextParts = {
  title: string;
  description: string;
};

/** A Feedback is one stored text: its title is the first line, the rest follows. */
export function joinFeedbackText({ title, description }: FeedbackTextParts) {
  return description === "" ? title : `${title}\n${description}`;
}

/**
 * Whether the title reads back as it was written. One of two lines does not,
 * nor does one of two sentences with nothing below it: every reader takes the
 * first for the title.
 */
export function isTitleKept(parts: FeedbackTextParts) {
  return splitComment(joinFeedbackText(parts)).title === parts.title;
}
