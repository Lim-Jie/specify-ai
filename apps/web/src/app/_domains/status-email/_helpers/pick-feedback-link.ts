function readWebUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

function siteHost(url: URL) {
  return url.hostname.toLowerCase().replace(/^www\./, "");
}

/**
 * The page a status email links to for one Feedback. `pageUrl` is written by
 * the Widget and only checked as a URL, so it is used only when it is http or
 * https on the Project's own domain or a subdomain of it; anything else falls
 * back to the Project's site address. Null when neither is a web address.
 */
export function pickFeedbackLink({
  pageUrl,
  siteUrl,
}: {
  pageUrl: string | null;
  siteUrl: string;
}) {
  const site = readWebUrl(siteUrl);
  if (!site) return null;

  const page = readWebUrl(pageUrl);
  if (page) {
    const host = siteHost(site);
    const pageHost = siteHost(page);
    if (pageHost === host || pageHost.endsWith(`.${host}`)) return page.href;
  }
  return site.href;
}
