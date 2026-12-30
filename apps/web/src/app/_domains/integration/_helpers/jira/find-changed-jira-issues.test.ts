import { describe, expect, it } from "vitest";
import { findChangedJiraIssues } from "./find-changed-jira-issues";

const SINCE = new Date("2026-05-01T00:00:00Z");
const BEFORE = new Date("2026-04-01T00:00:00Z");
const AFTER = new Date("2026-05-02T00:00:00Z");

const link = {
  issueId: "1",
  issueKey: "PAY-1",
  issueStatusCategory: "new",
  createdAt: BEFORE,
};
const issue = {
  id: "1",
  key: "PAY-1",
  statusCategory: "new",
  updatedAt: AFTER,
};

function compare(
  change: Partial<typeof issue> | null,
  { createdAt = BEFORE, unreadIds = [] as string[] } = {},
) {
  const { changed, absent } = findChangedJiraIssues({
    links: [{ ...link, createdAt }],
    issues: change ? [{ ...issue, ...change }] : [],
    unreadIds,
    since: SINCE,
  });
  return { changed: changed.length, absent: absent.length };
}

describe("findChangedJiraIssues", () => {
  it("leaves an issue in the recorded state alone", () => {
    expect(compare({})).toEqual({ changed: 0, absent: 0 });
  });

  it.each([{ statusCategory: "done" }, { key: "ENG-7" }])(
    "reports an issue that differs in %j",
    (change) => {
      expect(compare(change)).toEqual({ changed: 1, absent: 0 });
    },
  );

  it("leaves a difference older than the connection alone", () => {
    expect(compare({ statusCategory: "done", updatedAt: BEFORE })).toEqual({
      changed: 0,
      absent: 0,
    });
  });

  it("reports any difference of an issue linked since then", () => {
    expect(
      compare(
        { statusCategory: "done", updatedAt: BEFORE },
        { createdAt: AFTER },
      ),
    ).toEqual({ changed: 1, absent: 0 });
  });

  it("tells an issue Jira left out from one it failed to read", () => {
    expect(compare(null)).toEqual({ changed: 0, absent: 1 });
    expect(compare(null, { unreadIds: ["1"] })).toEqual({
      changed: 0,
      absent: 0,
    });
  });
});
