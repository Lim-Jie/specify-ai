import { describe, expect, it, vi } from "vitest";
import { createJiraIssueScreenshot } from "./create-jira-issue-screenshot";
import { JiraRequestError } from "./jira-rest-client";

const SCREENSHOT = {
  key: "feedback-screenshots/project_1/shot.png",
  filename: "screenshot.png",
  mimeType: "image/png",
};

const FILE = Buffer.from("png-bytes");

const INPUT = {
  authorization: "access-token",
  cloudId: "cloud-1",
  issueId: "10001",
  screenshot: SCREENSHOT,
};

function makeDeps(
  overrides: Partial<Parameters<typeof createJiraIssueScreenshot>[1]> = {},
) {
  return {
    readFile: vi.fn(async () => FILE),
    uploadAttachment: vi.fn(async () => {}),
    ...overrides,
  };
}

describe("createJiraIssueScreenshot", () => {
  it("uploads the stored Screenshot to the issue as a file", async () => {
    const deps = makeDeps();

    await expect(createJiraIssueScreenshot(INPUT, deps)).resolves.toEqual({
      attached: true,
    });
    expect(deps.readFile).toHaveBeenCalledWith(SCREENSHOT.key);
    expect(deps.uploadAttachment).toHaveBeenCalledWith(
      "access-token",
      "cloud-1",
      "10001",
      { file: FILE, name: "screenshot.png", mimeType: "image/png" },
    );
  });

  it("uploads nothing for a Feedback without that Screenshot", async () => {
    const deps = makeDeps();

    await expect(
      createJiraIssueScreenshot({ ...INPUT, screenshot: null }, deps),
    ).resolves.toEqual({ attached: false, reason: "no_screenshot" });
    expect(deps.uploadAttachment).not.toHaveBeenCalled();
  });

  it("reports a file gone from storage without uploading", async () => {
    const deps = makeDeps({ readFile: vi.fn(async () => null) });

    await expect(createJiraIssueScreenshot(INPUT, deps)).resolves.toEqual({
      attached: false,
      reason: "screenshot_missing",
    });
    expect(deps.uploadAttachment).not.toHaveBeenCalled();
  });

  it.each([
    ["the user may not attach files", new JiraRequestError(403, "", "/x")],
    ["the file is over the site's limit", new JiraRequestError(413, "", "/x")],
    ["Jira is unreachable", new TypeError("fetch failed")],
  ])("leaves the issue alone when %s", async (_, error) => {
    const deps = makeDeps({
      uploadAttachment: vi.fn().mockRejectedValue(error),
    });

    await expect(createJiraIssueScreenshot(INPUT, deps)).resolves.toEqual({
      attached: false,
      reason: "upload_failed",
    });
  });
});
