import { getStorageObject } from "@/server/storage/objects";
import { addJiraIssueAttachment } from "./jira-rest-client";

type ScreenshotForIssue = {
  key: string;
  filename: string;
  mimeType: string;
};

type CreateJiraIssueScreenshotInput = {
  authorization: string;
  cloudId: string;
  issueId: string;
  screenshot: ScreenshotForIssue | null;
};

type CreateJiraIssueScreenshotDeps = {
  readFile: (key: string) => Promise<Buffer | null>;
  uploadAttachment: typeof addJiraIssueAttachment;
};

const defaultDeps: CreateJiraIssueScreenshotDeps = {
  readFile: (key) => getStorageObject({ key }),
  uploadAttachment: addJiraIssueAttachment,
};

/**
 * Attaches a Screenshot of the Feedback to its issue as a file, so Jira keeps
 * the picture itself. Never throws: the description already links to the
 * screenshot, so a failed upload (no attachment permission, attachments off,
 * a file over the site's limit) must not fail or retry the issue.
 */
export async function createJiraIssueScreenshot(
  {
    authorization,
    cloudId,
    issueId,
    screenshot,
  }: CreateJiraIssueScreenshotInput,
  deps: CreateJiraIssueScreenshotDeps = defaultDeps,
) {
  if (!screenshot) return { attached: false, reason: "no_screenshot" } as const;

  try {
    const file = await deps.readFile(screenshot.key);
    if (!file) {
      return { attached: false, reason: "screenshot_missing" } as const;
    }

    await deps.uploadAttachment(authorization, cloudId, issueId, {
      file,
      name: screenshot.filename,
      mimeType: screenshot.mimeType,
    });
    return { attached: true } as const;
  } catch {
    return { attached: false, reason: "upload_failed" } as const;
  }
}

export type CreateJiraIssueScreenshotOutput = Awaited<
  ReturnType<typeof createJiraIssueScreenshot>
>;
