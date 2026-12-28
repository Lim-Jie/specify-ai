import { describe, expect, it } from "vitest";
import { getDeleteFeedbackNotice } from "./delete-feedback-notice";

const plain = {
  status: "new",
  voiceConversationId: null,
  issueLink: null,
  linearIssueLink: null,
  jiraIssueLink: null,
  trelloIssueLink: null,
  links: [],
};

describe("getDeleteFeedbackNotice", () => {
  it("offers the archive in place of deleting", () => {
    const notice = getDeleteFeedbackNotice(plain);

    expect(notice).toContain("This cannot be undone.");
    expect(notice).toContain("To keep it, archive it instead.");
    expect(notice).not.toContain("Linked issues");
    expect(notice).not.toContain("conversation");
  });

  it("does not offer it for an archived Feedback", () => {
    expect(getDeleteFeedbackNotice({ ...plain, status: "closed" })).not.toMatch(
      /archive/i,
    );
  });

  it("says that the linked issues and the conversation stay", () => {
    const notice = getDeleteFeedbackNotice({
      ...plain,
      jiraIssueLink: {},
      voiceConversationId: "conversation_1",
    });

    expect(notice).toContain("Linked issues stay in their tracker.");
    expect(notice).toContain("Its conversation is kept.");
  });
});
