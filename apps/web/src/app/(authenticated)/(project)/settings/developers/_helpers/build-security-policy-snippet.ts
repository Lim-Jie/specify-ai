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
    // The assistant opens its own copy of the page in a frame on the page.
    "frame-src 'self';",
    "frame-ancestors 'self';",
  ].join("\n");
}
