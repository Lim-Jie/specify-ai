import { describe, expect, it } from "vitest";

import { buildProviderSnippet } from "./install-snippets";

const PROJECT_ID = "proj_abc123";

describe("buildProviderSnippet", () => {
  it("carries the Project public ID", () => {
    expect(buildProviderSnippet(PROJECT_ID)).toBe(
      `<FeedbackProvider projectId="${PROJECT_ID}">
  {children}
</FeedbackProvider>`,
    );
  });

  it("names the instance when it is self-hosted", () => {
    const apiOrigin = "https://feedback.example.com";
    expect(buildProviderSnippet(PROJECT_ID, apiOrigin)).toBe(
      `<FeedbackProvider projectId="${PROJECT_ID}" apiOrigin="${apiOrigin}">
  {children}
</FeedbackProvider>`,
    );
  });
});
