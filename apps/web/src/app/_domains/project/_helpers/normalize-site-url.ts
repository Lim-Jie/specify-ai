import { normalizeDomain } from "./normalize-domain";

/** A Project's site address until it has one online. 3000 is the usual port. */
export const LOCAL_SITE_URL = "http://localhost:3000";

const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;
const LOCALHOST = /^localhost(?:[:/?#]|$)/i;

/**
 * A user-provided address reduced to the site's origin, exactly as entered:
 * the scheme, the host with any `www.`, and any port. A path is dropped.
 * Without a scheme it is https, or http on localhost.
 *
 * Accepts: "https://www.acme.com/shop", "acme.com", "localhost:3101".
 * Returns: "https://www.acme.com", "https://acme.com", "http://localhost:3101".
 * Returns null for anything but an http(s) address of a valid domain or of
 * localhost.
 */
export function normalizeSiteUrl(input: string): string | null {
  const value = input.trim();
  if (!value) return null;

  const scheme = LOCALHOST.test(value) ? "http" : "https";
  let url: URL;
  try {
    url = new URL(HAS_SCHEME.test(value) ? value : `${scheme}://${value}`);
  } catch {
    return null;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (url.hostname !== "localhost" && !normalizeDomain(url.hostname)) {
    return null;
  }
  return url.origin;
}
