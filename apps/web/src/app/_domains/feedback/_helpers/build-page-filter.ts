import { REDACTED, redactPageUrl } from "@workspace/widget-core";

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
  const hasSecret = page !== url || page.includes(encodeURIComponent(REDACTED));
  if (!hasSecret) {
    return { where: { pageUrl: url }, isOnPage: () => true };
  }
  const [path = page] = page.split(/[?#]/);
  return {
    where: { pageUrl: { startsWith: path } },
    isOnPage: ({ pageUrl }: { pageUrl: string | null }) =>
      pageUrl !== null && redactPageUrl(pageUrl) === page,
  };
}
