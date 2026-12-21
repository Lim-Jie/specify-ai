// A self-hosted instance passes its own origin: without it the widget talks to
// the cloud default and the Project ID is unknown there.
export function buildProviderSnippet(projectId: string, apiOrigin?: string) {
  const origin = apiOrigin ? ` apiOrigin="${apiOrigin}"` : "";
  return `<FeedbackProvider projectId="${projectId}"${origin}>
  {children}
</FeedbackProvider>`;
}
