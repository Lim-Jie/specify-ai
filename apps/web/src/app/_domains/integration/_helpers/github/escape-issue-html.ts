import type { CustomMetadata, DiagnosticTrail } from "@workspace/widget-core";
import type { FeedbackForIssue, IssueRecording } from "./format-issue-body";

// GitHub renders an Issue body as Markdown with HTML: it removes a tag it does
// not know, such as `<Button>`, and a tag it keeps, such as `<div>`, can swallow
// what follows. As entities, both read as written.
function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
}

function escapeConsoleMessages(
  trail: DiagnosticTrail | null | undefined,
): DiagnosticTrail | null | undefined {
  if (!trail) return trail;
  return {
    ...trail,
    console: trail.console.map((entry) => ({
      ...entry,
      message: escapeHtml(entry.message),
    })),
  };
}

function escapeCustomMetadata(
  customMetadata: CustomMetadata | null | undefined,
): CustomMetadata | null | undefined {
  if (!customMetadata) return customMetadata;
  return Object.fromEntries(
    Object.entries(customMetadata).map(([key, value]) => [
      escapeHtml(key),
      typeof value === "string" ? escapeHtml(value) : value,
    ]),
  );
}

function escapeTimeline(
  recording: IssueRecording | null | undefined,
): IssueRecording | null | undefined {
  if (!recording?.timeline) return recording;
  return {
    ...recording,
    timeline: {
      ...recording.timeline,
      entries: recording.timeline.entries.map((entry) =>
        entry.kind === "console"
          ? {
              ...entry,
              entry: {
                ...entry.entry,
                message: escapeHtml(entry.entry.message),
              },
            }
          : entry,
      ),
    },
  };
}

/**
 * The Feedback with the text people and pages wrote (the comment, how it is
 * now, names, console messages and Custom metadata) escaped for a GitHub Issue
 * body. Only the GitHub path calls it: the Markdown handed to coding agents
 * keeps the text as it is.
 */
export function escapeIssueHtml(feedback: FeedbackForIssue): FeedbackForIssue {
  return {
    ...feedback,
    comment: escapeHtml(feedback.comment),
    currentState: feedback.currentState
      ? escapeHtml(feedback.currentState)
      : feedback.currentState,
    reviewerName: escapeHtml(feedback.reviewerName),
    videoTitle: feedback.videoTitle
      ? escapeHtml(feedback.videoTitle)
      : feedback.videoTitle,
    diagnosticTrail: escapeConsoleMessages(feedback.diagnosticTrail),
    customMetadata: escapeCustomMetadata(feedback.customMetadata),
    recording: escapeTimeline(feedback.recording),
  };
}
