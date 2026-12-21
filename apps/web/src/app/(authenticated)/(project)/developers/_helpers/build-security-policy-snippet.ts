/** What Specify needs from a site with a Content-Security-Policy. */
export function buildSecurityPolicySnippet(
  origin: string,
  voiceAddress: string | null,
) {
  return [
    `script-src ${origin};`,
    `connect-src ${[origin, voiceAddress].filter(Boolean).join(" ")};`,
    // The pictures of a comment come from the dashboard, a new one is a blob.
    `img-src ${origin} data: blob:;`,
  ].join("\n");
}
