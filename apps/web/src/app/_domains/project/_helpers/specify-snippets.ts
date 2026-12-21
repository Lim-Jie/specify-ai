/** The name on npm. Every install command and import is written from it. */
export const SPECIFY_PACKAGE = "specify-ai";

export const SPECIFY_INSTALL_COMMAND = `npm install ${SPECIFY_PACKAGE}`;

export function buildSpecifyReactSnippet(projectId: string, origin: string) {
  return `import { Specify } from "${SPECIFY_PACKAGE}/react";

<body>
  {children}
  <Specify
    projectId="${projectId}"
    apiOrigin="${origin}"
  />
</body>`;
}

export function buildSpecifyJavaScriptSnippet(
  projectId: string,
  origin: string,
) {
  return `import { init } from "${SPECIFY_PACKAGE}";

init({
  projectId: "${projectId}",
  apiOrigin: "${origin}",
});`;
}

/** Needs no install: the script reads the instance from its own address. */
export function buildSpecifyScriptSnippet(projectId: string, origin: string) {
  return `<script
  src="${origin}/specify.js"
  data-project-id="${projectId}"
  defer
></script>`;
}
