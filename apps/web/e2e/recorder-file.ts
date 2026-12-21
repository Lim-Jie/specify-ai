import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { Page } from "@playwright/test";

// Read on use, never at import: Knip loads this module from the repo root.
function readWidgetFile(path: string) {
  return readFileSync(
    join(process.cwd(), "node_modules/@workspace/widget", path),
  );
}

/** Beside the script embed, whatever page loads it. */
export const RECORDER_FILE_PATTERN = "**/e2e/recorder.iife.js";

/**
 * Serves the recorder file from the workspace build. Returns the URL of every
 * request for it.
 */
export async function routeRecorderFile(page: Page) {
  const requested: string[] = [];
  const file = readWidgetFile("dist/recorder.iife.js");
  await page.route(RECORDER_FILE_PATTERN, (route) => {
    requested.push(route.request().url());
    return route.fulfill({
      status: 200,
      contentType: "text/javascript; charset=utf-8",
      body: file,
    });
  });
  return requested;
}
