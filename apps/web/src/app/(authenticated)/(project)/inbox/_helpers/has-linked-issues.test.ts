import { expect, it } from "vitest";
import { hasLinkedIssues } from "./has-linked-issues";

const plain = {
  issueLink: null,
  linearIssueLink: null,
  jiraIssueLink: null,
  trelloIssueLink: null,
  links: [],
};

it("finds an issue in any Tracker and an attached GitHub item", () => {
  expect(hasLinkedIssues(plain)).toBe(false);
  expect(hasLinkedIssues({ ...plain, issueLink: {} })).toBe(true);
  expect(hasLinkedIssues({ ...plain, linearIssueLink: {} })).toBe(true);
  expect(hasLinkedIssues({ ...plain, jiraIssueLink: {} })).toBe(true);
  expect(hasLinkedIssues({ ...plain, trelloIssueLink: {} })).toBe(true);
  expect(hasLinkedIssues({ ...plain, links: [{}] })).toBe(true);
});
