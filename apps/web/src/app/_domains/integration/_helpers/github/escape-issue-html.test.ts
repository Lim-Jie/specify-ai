import { formatCustomMetadataLines } from "@/app/_domains/feedback";
import { describe, expect, it } from "vitest";
import { escapeIssueHtml } from "./escape-issue-html";
import { formatIssueBody } from "./format-issue-body";

const feedback: Parameters<typeof formatIssueBody>[0] = {
  id: "fb_1",
  comment: "The <Button> is too small & <div> overlaps",
  currentState: "The <Button> is 12px",
  pageUrl: "https://example.com/settings",
  selector: "#save",
  clickX: null,
  clickY: null,
  browserName: "Chrome",
  browserVersion: "130",
  os: "macOS",
  viewportWidth: 1280,
  viewportHeight: 720,
  screenshotUrl: null,
  reviewerName: "Ada <QA>",
  metadata: null,
  diagnosticTrail: {
    console: [
      {
        level: "error",
        message: "Warning: <div> cannot appear as a child of <tbody>",
        timestamp: 0,
      },
    ],
    network: [],
  },
  customMetadata: { plan: "<Pro> & up", seats: 3 },
  projectId: "proj_1",
  dashboardUrl: "https://app.example.com/inbox?feedback=fb_1",
};

describe("escapeIssueHtml", () => {
  const body = formatIssueBody(escapeIssueHtml(feedback));

  it("escapes the comment so GitHub keeps every word", () => {
    expect(body).toContain(
      "> The &lt;Button> is too small &amp; &lt;div> overlaps",
    );
  });

  it("escapes how it is now, the reviewer's name and the console lines", () => {
    expect(body).toContain("**How it is now:** The &lt;Button> is 12px");
    expect(body).toContain("Submitted by Ada &lt;QA>");
    expect(body).toContain(
      "Warning: &lt;div> cannot appear as a child of &lt;tbody>",
    );
  });

  it("escapes Custom metadata values and leaves other values as they are", () => {
    expect(body).toContain("- plan: &lt;Pro> &amp; up");
    expect(body).toContain("- seats: 3");
  });

  it("escapes the console lines of a Recording's Timeline", () => {
    const withTimeline = formatIssueBody(
      escapeIssueHtml({
        ...feedback,
        recording: {
          form: "automatic",
          playerUrl: "https://app.example.com/inbox?feedback=fb_1&player=true",
          durationMs: 5_000,
          startedAt: 0,
          timeline: {
            entries: [
              {
                kind: "console",
                timestamp: 0,
                offsetMs: -1_000,
                entry: {
                  level: "warn",
                  message: "<Suspense> boundary resolved",
                  timestamp: 0,
                },
              },
            ],
            droppedCount: 0,
            afterSelectionCount: 0,
          },
        },
      }),
    );

    expect(withTimeline).toContain("&lt;Suspense> boundary resolved");
    expect(withTimeline).not.toContain("<Suspense>");
  });

  it("leaves no raw tag from the Feedback in the body", () => {
    expect(body).not.toMatch(/<(Button|div|tbody|QA|Pro)>/);
  });

  it("leaves the Feedback itself, and the Markdown for coding agents, unchanged", () => {
    escapeIssueHtml(feedback);

    expect(feedback.comment).toBe("The <Button> is too small & <div> overlaps");
    expect(formatCustomMetadataLines(feedback.customMetadata)).toEqual([
      "- plan: <Pro> & up",
      "- seats: 3",
    ]);
  });
});
