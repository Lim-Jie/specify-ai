import { withoutAccessParam } from "./token.js";

// A site that routes with the fragment shows another page for each one.
function isRoute(fragment: string) {
  return fragment.startsWith("#/") || fragment.startsWith("#!");
}

// They say how the Reviewer arrived, not which page they are on.
function isTrackingParam(name: string) {
  return name.toLowerCase().startsWith("utm_");
}

/** What two addresses of one page share, or the address itself when it is not one. */
function pageKey(href: string) {
  try {
    const url = new URL(withoutAccessParam(href));
    const params = [...url.searchParams].filter(
      ([name]) => !isTrackingParam(name),
    );
    const query = new URLSearchParams(params).toString();
    const route = isRoute(url.hash) ? url.hash : "";
    return `${url.origin}${url.pathname}?${query}${route}`;
  } catch {
    return href;
  }
}

/**
 * Whether two addresses show the same page. A fragment counts only when the
 * site routes with it, as in `#/pricing`, and `utm_` tags never do.
 */
export function isSamePage(a: string, b: string) {
  return pageKey(a) === pageKey(b);
}
