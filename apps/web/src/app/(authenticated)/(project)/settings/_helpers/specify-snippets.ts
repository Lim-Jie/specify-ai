/** Works on any site: the script reads the instance from its own address. */
export function buildSpecifyScriptSnippet(projectId: string, origin: string) {
  return `<script src="${origin}/specify.js" data-project-id="${projectId}" defer></script>`;
}

export function buildSpecifyReactSnippet(projectId: string, origin: string) {
  return `import { Specify } from "@specify/assistant/react";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html>
      <body>
        {children}
        <Specify
          projectId="${projectId}"
          apiOrigin="${origin}"
        />
      </body>
    </html>
  );
}`;
}
