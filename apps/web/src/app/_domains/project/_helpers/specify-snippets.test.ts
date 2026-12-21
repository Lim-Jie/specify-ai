import { describe, expect, it } from "vitest";
import {
  buildSpecifyJavaScriptSnippet,
  buildSpecifyReactSnippet,
  buildSpecifyScriptSnippet,
  SPECIFY_INSTALL_COMMAND,
  SPECIFY_PACKAGE,
} from "./specify-snippets";

const PROJECT_ID = "proj_abc123";
const ORIGIN = "https://specify.example.com";

describe("the Specify snippets", () => {
  it("imports the React component from the package it installs", () => {
    const snippet = buildSpecifyReactSnippet(PROJECT_ID, ORIGIN);

    expect(SPECIFY_INSTALL_COMMAND).toBe(`npm install ${SPECIFY_PACKAGE}`);
    expect(snippet).toContain(
      `import { Specify } from "${SPECIFY_PACKAGE}/react";`,
    );
    expect(snippet).toContain(`projectId="${PROJECT_ID}"`);
    expect(snippet).toContain(`apiOrigin="${ORIGIN}"`);
  });

  it("starts from JavaScript with the same Project and instance", () => {
    expect(buildSpecifyJavaScriptSnippet(PROJECT_ID, ORIGIN)).toBe(
      `import { init } from "${SPECIFY_PACKAGE}";

init({
  projectId: "${PROJECT_ID}",
  apiOrigin: "${ORIGIN}",
});`,
    );
  });

  it("is one script tag served by this instance", () => {
    expect(buildSpecifyScriptSnippet(PROJECT_ID, ORIGIN)).toBe(
      `<script
  src="${ORIGIN}/specify.js"
  data-project-id="${PROJECT_ID}"
  defer
></script>`,
    );
  });
});
