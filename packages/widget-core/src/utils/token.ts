import { STORAGE_KEY_TOKEN, URL_PARAM_ACCESS } from "../constants.js";

/** The Reviewer token this browser was given for a PIN, or null. */
export function readReviewerToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(STORAGE_KEY_TOKEN);
  } catch {
    // Storage can be blocked, such as in a frame of another site
    return null;
  }
}

export function storeReviewerToken(token: string) {
  try {
    localStorage.setItem(STORAGE_KEY_TOKEN, token);
  } catch {
    // The Widget still starts, and the PIN is asked for again on the next page
  }
}

/**
 * Whether the address asks for a PIN. With a value, the parameter belongs to the
 * site and is left alone.
 */
export function isAccessRequested(href: string) {
  return new URL(href).searchParams.get(URL_PARAM_ACCESS) === "";
}

/** The address without the parameter that asks for a PIN. */
export function withoutAccessParam(href: string) {
  // Left alone without one: rewriting the query may re-encode it.
  if (!isAccessRequested(href)) return href;
  const url = new URL(href);
  url.searchParams.delete(URL_PARAM_ACCESS);
  return url.toString();
}
