import {
  DIAGNOSTICS_REDACT_BY_VALUE_ENDINGS,
  DIAGNOSTICS_REDACT_BY_VALUE_PARAMS,
  DIAGNOSTICS_REDACT_ENDINGS,
  DIAGNOSTICS_REDACT_PARAMS,
} from "../constants.js";

export const REDACTED = "[redacted]";

const LEAST_SECRET_LENGTH = 8;
// A number, or words such as `about-us`: what a site calls one of its pages.
const PLAIN_VALUE = /^(?:\d{1,15}|[a-z]+(?:[-_ ][a-z]+)*)$/;

// Normalise so `access_token`, `access-token`, `accessToken` and
// `access[token]` collapse to the same key, letting a small denylist cover the
// common spellings.
function normalizeParam(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

type NameList = { names: readonly string[]; endings: readonly string[] };

const ALWAYS: NameList = {
  names: DIAGNOSTICS_REDACT_PARAMS,
  endings: DIAGNOSTICS_REDACT_ENDINGS,
};
const BY_VALUE: NameList = {
  names: DIAGNOSTICS_REDACT_BY_VALUE_PARAMS,
  endings: DIAGNOSTICS_REDACT_BY_VALUE_ENDINGS,
};

const isListed = (key: string, { names, endings }: NameList) =>
  names.includes(key) || endings.some((ending) => key.endsWith(ending));

/** Long enough, and neither a number nor plain words. */
export function looksLikeSecret(value: string) {
  return value.length >= LEAST_SECRET_LENGTH && !PLAIN_VALUE.test(value);
}

/**
 * Whether a parameter holds a secret: by its name, or for a name that sites
 * also give to something harmless, by its name and its value.
 */
export function isSensitiveParam(name: string, value: string): boolean {
  const key = normalizeParam(name);
  return (
    isListed(key, ALWAYS) || (isListed(key, BY_VALUE) && looksLikeSecret(value))
  );
}

type OnSecret = (raw: string, value: string) => void;

function hideInPair(pair: string, onSecret?: OnSecret) {
  const at = pair.indexOf("=") + 1;
  const raw = pair.slice(at);
  const [param] = new URLSearchParams(pair);
  if (at === 0 || raw === "" || !param) return pair;
  const [name, value] = param;
  if (isSensitiveParam(name, value)) {
    onSecret?.(raw, value);
    return `${pair.slice(0, at)}${encodeURIComponent(REDACTED)}`;
  }
  // An address in the parameter, as in `?next=/invite?token=…`.
  const nested = value.includes("=") ? hideSecrets(value, onSecret) : value;
  return nested === value
    ? pair
    : `${pair.slice(0, at)}${encodeURIComponent(nested)}`;
}

/**
 * The address with the value of each secret parameter hidden, wherever it
 * stands: in the query, after the `#` as a sign-in returns `#access_token=…`,
 * or in the query of a route, as in `#/reset?token=…`. `onSecret` is told each
 * value, as it is written and as it reads.
 */
export function hideSecrets(address: string, onSecret?: OnSecret): string {
  return address
    .split(/([?#])/)
    .map((part) =>
      part
        .split("&")
        .map((pair) => hideInPair(pair, onSecret))
        .join("&"),
    )
    .join("");
}

/**
 * Hide the *values* of sensitive params in a URL, and leave everything else as
 * it is written. Done client-side so secrets never leave the host page.
 */
export function redactUrl(rawUrl: string): string {
  return hideSecrets(rawUrl);
}
