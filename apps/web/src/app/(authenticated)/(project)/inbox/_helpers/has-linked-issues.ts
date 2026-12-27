export type LinkedFeedback = {
  issueLink: object | null;
  linearIssueLink: object | null;
  jiraIssueLink: object | null;
  trelloIssueLink: object | null;
  links: object[];
};

/** Whether a Feedback has an issue in a Tracker or an attached GitHub item. */
export function hasLinkedIssues(feedback: LinkedFeedback) {
  return (
    feedback.issueLink !== null ||
    feedback.linearIssueLink !== null ||
    feedback.jiraIssueLink !== null ||
    feedback.trelloIssueLink !== null ||
    feedback.links.length > 0
  );
}
