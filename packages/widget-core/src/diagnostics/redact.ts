import {
  DIAGNOSTICS_REDACT_BY_VALUE_ENDINGS,
  DIAGNOSTICS_REDACT_BY_VALUE_PARAMS,
  DIAGNOSTICS_REDACT_ENDINGS,
  DIAGNOSTICS_REDACT_PARAMS,
} from "../constants.js";

export const REDACTED = "[redacted]";

export const LEAST_SECRET_LENGTH = 8;
// A number, an id such as `SKU-10234`, or words such as `about-us` and
// `createdAt`: what a site calls one of its pages. A longer word is no word.
const PLAIN_VALUE =
  /^(?:\d{1,15}|[A-Za-z]{1,6}-\d{1,8}|[a-z]{1,15}(?:[-_ A-Z][a-z]{1,15})*)$/;
// Addresses in one another. Past any a site writes, and long before a crafted
// one runs out of stack.
const MAX_NESTED = 5;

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

/** Long enough, and neither a number, an id nor plain words. */
function looksLikeSecret(value: string) {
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

function hideInPair(
  pair: string,
  onSecret: OnSecret | undefined,
  depth: number,
) {
  const at = pair.indexOf("=") + 1;
  const raw = pair.slice(at);
  if (at === 0 || raw === "") return pair;
  const [param] = new URLSearchParams(pair);
  if (!param) return pair;
  const [name, value] = param;
  // An address in the parameter, as in `?next=/invite?token=…`.
  const nests = value.includes("=");
  if (isSensitiveParam(name, value) || (nests && depth === MAX_NESTED)) {
    onSecret?.(raw, value);
    return `${pair.slice(0, at)}${encodeURIComponent(REDACTED)}`;
  }
  const nested = nests ? hideSecrets(value, onSecret, depth + 1) : value;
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
export function hideSecrets(
  address: string,
  onSecret?: OnSecret,
  depth = 0,
): string {
  // Kept whole until a pair changes: a crafted address has millions of them.
  let safe = "";
  let kept = 0;
  let start = 0;
  for (let at = 0; at <= address.length; at += 1) {
    // Past the end stands the empty text, which ends the last pair.
    if (!"?#&".includes(address.charAt(at))) continue;
    const pair = address.slice(start, at);
    const hidden = hideInPair(pair, onSecret, depth);
    if (hidden !== pair) {
      safe += address.slice(kept, start) + hidden;
      kept = at;
    }
    start = at + 1;
  }
  return safe + address.slice(kept);
}

/**
 * Hide the *values* of sensitive params in a URL, and leave everything else as
 * it is written. Done client-side so secrets never leave the host page.
 */
export function redactUrl(rawUrl: string): string {
  return hideSecrets(rawUrl);
}

// An address ends at a space, a quote or an angle bracket, and at the backslash
// that escapes one inside JSON. There, `\u0026` is its `&`. The bound keeps a
// long text within the stack of the expression.
const RUN_OF_TEXT = /[^\s"'`<>\\]+(?:\\u0026[^\s"'`<>\\]*){0,1000}/g;
const ESCAPED_AND = /(\\u0026|&amp;)/;
// What a sentence puts after an address, and an address seldom ends with.
const AFTER_ADDRESS = ".,;:!)*|";

function hideInAddress(address: string) {
  return address.split(ESCAPED_AND).map(redactUrl).join("");
}

/**
 * The text with the secrets of each address in it hidden, whole or relative, as
 * in `/reset?token=…`. `hide` says how, for a caller that knows better.
 */
export function redactAddresses(
  text: string,
  hide: (address: string) => string = hideInAddress,
): string {
  let safe = "";
  let kept = 0;
  for (const { 0: run, index } of text.matchAll(RUN_OF_TEXT)) {
    if (!/[?#]/.test(run)) continue;
    let end = run.length;
    while (AFTER_ADDRESS.includes(run.charAt(end - 1))) end -= 1;
    safe += text.slice(kept, index) + hide(run.slice(0, end));
    kept = index + end;
  }
  return safe + text.slice(kept);
}
