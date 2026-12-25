import { DIAGNOSTICS_REDACT_PARAMS } from "../constants.js";

const REDACTED = "[redacted]";

// Normalise so `access_token`, `access-token` and `accessToken` collapse to the
// same key, letting a small denylist cover the common spellings.
function normalizeParam(name: string): string {
  return name.toLowerCase().replace(/[_-]/g, "");
}

const REDACT_SET = new Set(DIAGNOSTICS_REDACT_PARAMS.map(normalizeParam));

// As in `reset_token` or `new_password`. Not a name that only contains one,
// such as `tokenCount`, and never by `code`, which `postcode` ends with too.
const SENSITIVE_ENDINGS = ["token", "secret", "password"];

/** Whether a name matches the Diagnostic Trail's sensitive-parameter denylist. */
export function isSensitiveParam(name: string): boolean {
  const key = normalizeParam(name);
  return (
    REDACT_SET.has(key) ||
    SENSITIVE_ENDINGS.some((ending) => key.endsWith(ending))
  );
}

/** The parameters with each sensitive value hidden, or null when none is. */
function redactParams(query: string) {
  const params = [...new URLSearchParams(query)];
  if (!params.some(([name]) => isSensitiveParam(name))) return null;
  return new URLSearchParams(
    params.map(([name, value]) => [
      name,
      isSensitiveParam(name) ? REDACTED : value,
    ]),
  ).toString();
}

// Parameters after the `#`, as a sign-in returns `#access_token=…`, or in the
// query of a route, as in `#/reset?token=…`. Without `=`, it is an anchor.
function redactFragment(fragment: string) {
  const at = fragment.indexOf("?");
  const query = fragment.slice(at + 1);
  if (!query.includes("=")) return null;
  const redacted = redactParams(query);
  return redacted === null ? null : `${fragment.slice(0, at + 1)}${redacted}`;
}

/**
 * Strip the *values* of sensitive params, in the query and after the `#`,
 * from a URL while keeping the keys, scheme, host and path. Done client-side
 * so secrets never leave the host page. Best-effort: an unparseable URL is
 * returned unchanged.
 */
export function redactUrl(rawUrl: string): string {
  try {
    const base =
      typeof window !== "undefined" ? window.location.href : undefined;
    const url = new URL(rawUrl, base);
    const search = redactParams(url.search.slice(1));
    const hash = redactFragment(url.hash.slice(1));
    if (search === null && hash === null) return rawUrl;
    if (search !== null) url.search = search;
    if (hash !== null) url.hash = hash;
    return url.toString();
  } catch {
    return rawUrl;
  }
}

/** Whether `redactUrl` has hidden a value in this address before. */
export function isRedacted(address: string) {
  return address.includes(encodeURIComponent(REDACTED));
}

/**
 * What hides the secrets of `address` in a text that repeats its query or its
 * fragment, as a link to `#top` does once it is made whole. Null when the
 * address has none.
 */
export function createAddressRedactor(address: string) {
  const { search, hash } = new URL(address);
  const safe = new URL(redactUrl(address));
  const hidden = [
    { from: search, to: safe.search },
    { from: hash, to: safe.hash },
  ].filter(({ from, to }) => from !== to);
  if (hidden.length === 0) return null;
  return (text: string) =>
    hidden.reduce((safer, { from, to }) => safer.replaceAll(from, to), text);
}
