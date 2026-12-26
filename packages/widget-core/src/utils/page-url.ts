import { redactUrl } from "../diagnostics/redact.js";
import { withoutAccessParam } from "./token.js";

/**
 * A page address as Specify saves, records or sends it: without the
 * parameter that asked for a PIN, and with the values of secret parameters
 * hidden, as a reset, invite or sign-in link carries them.
 */
export function redactPageUrl(href: string) {
  let page = href;
  try {
    page = withoutAccessParam(href);
  } catch {
    // Not a URL. A server also reads what was saved without a check.
  }
  return redactUrl(page);
}

// A site that routes with the fragment shows another page for each one. Without
// the slash or the `!`, it cannot be told from an anchor.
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
  const [safeA, safeB] = [redactUrl(a), redactUrl(b)];
  const bothHaveSecrets = safeA !== a && safeB !== b;
  // A saved address has its secrets hidden, the page's own still has them.
  return bothHaveSecrets
    ? pageKey(a) === pageKey(b)
    : pageKey(safeA) === pageKey(safeB);
}
