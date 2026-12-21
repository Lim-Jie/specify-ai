/** What the assistant needs from a site with a Content-Security-Policy. */
export function buildSecurityPolicySnippet(origin: string) {
  return [
    `script-src ${origin};`,
    `connect-src ${origin}`,
    `  wss://livekit.example.com;`,
    // The pictures of a comment come from the dashboard, a new one is a blob.
    `img-src ${origin} data: blob:;`,
  ].join("\n");
}
