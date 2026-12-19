import { URL_PARAM_TOKEN } from "@fasterfixes/core";

/** The address without the Reviewer token, which must never leave the page. */
export function withoutToken(href: string) {
  const url = new URL(href);
  // Left alone without one: rewriting the query may re-encode it.
  if (!url.searchParams.has(URL_PARAM_TOKEN)) return href;
  url.searchParams.delete(URL_PARAM_TOKEN);
  return url.toString();
}

/** Same path and query, whatever the fragment. */
export function isSamePage(a: string, b: string) {
  const left = new URL(withoutToken(a));
  const right = new URL(withoutToken(b));
  return (
    left.origin === right.origin &&
    left.pathname === right.pathname &&
    left.search === right.search
  );
}
