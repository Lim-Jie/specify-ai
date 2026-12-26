import { holdsSecret, redactPageUrl } from "@workspace/widget-core";

/**
 * Finds the Feedback of the page at `url`. A page's secret is hidden in what is
 * stored now and whole in what was stored before, and the caller may send it
 * either way, so a page that has one is matched by its hidden address.
 *
 * `where` narrows the query and may keep too many rows; `isOnPage` then says
 * which of them are on the page.
 */
export function buildPageFilter(url: string) {
  const page = redactPageUrl(url);
  if (!holdsSecret(url)) {
    // A link that asks for a PIN is stored without the parameter that does.
    const where =
      page === url ? { pageUrl: url } : { pageUrl: { in: [url, page] } };
    return { where, isOnPage: () => true };
  }
  // Up to the first hidden part: a stored address may differ from there on.
  const [start = page] = page.split(/[?#]|%5Bredacted/);
  return {
    where: { pageUrl: { startsWith: start } },
    isOnPage: ({ pageUrl }: { pageUrl: string | null }) =>
      pageUrl !== null && redactPageUrl(pageUrl) === page,
  };
}
