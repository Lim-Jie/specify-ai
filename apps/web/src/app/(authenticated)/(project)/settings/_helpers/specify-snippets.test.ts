import { describe, expect, it } from "vitest";
import {
  buildSpecifyReactSnippet,
  buildSpecifyScriptSnippet,
} from "./specify-snippets";

const PROJECT_ID = "proj_abc123";
const ORIGIN = "https://specify.example.com";

describe("the Specify snippets", () => {
  it("is one script tag served by this instance", () => {
    expect(buildSpecifyScriptSnippet(PROJECT_ID, ORIGIN)).toBe(
      `<script src="${ORIGIN}/specify.js" data-project-id="${PROJECT_ID}" defer></script>`,
    );
  });

  it("is one React component that names this instance", () => {
    const snippet = buildSpecifyReactSnippet(PROJECT_ID, ORIGIN);

    expect(snippet).toContain(
      'import { Specify } from "@specify/assistant/react";',
    );
    expect(snippet).toContain(`projectId="${PROJECT_ID}"`);
    expect(snippet).toContain(`apiOrigin="${ORIGIN}"`);
  });
});
