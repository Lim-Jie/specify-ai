import {
  DIAGNOSTICS_REDACT_BY_VALUE_ENDINGS,
  DIAGNOSTICS_REDACT_BY_VALUE_PARAMS,
  DIAGNOSTICS_REDACT_ENDINGS,
  DIAGNOSTICS_REDACT_PARAMS,
  REDACT_PATH_ENDINGS,
  REDACT_PATH_NAMES,
} from "../constants.js";

export const REDACTED = "[redacted]";

export const LEAST_SECRET_LENGTH = 8;
// A number, an id such as `SKU-10234`, or words such as `about-us` and
// `createdAt`: what a site calls one of its pages. A longer word is no word.
const PLAIN_VALUE =
  /^(?:\d{1,15}|[A-Za-z]{1,6}-\d{1,8}|[a-z]{1,15}(?:[-_ A-Z][a-z]{1,15})*)$/;
// The name of a page in a path, such as `iphone-15-pro`, `2026-12-27` or
// `UserGuide_v2.1.html`: between the marks a word, a number, or one after the
// other. A secret changes between letters and digits more often.
const SLUG_PART =
  "(?:[A-Z]?[a-z]{0,20}(?:[A-Z][a-z]{2,20})*\\d{0,4}|[A-Z]{1,7}|\\d{1,15}|\\d{1,4}[a-z]{1,10})";
const SLUG = new RegExp(`^${SLUG_PART}(?:-${SLUG_PART})*$`);
// It says who may come in, whatever it is called.
const JWT = /^eyJ[\w-]+\.eyJ[\w-]+\.[\w-]*$/;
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

const IN_PATH: NameList = {
  names: REDACT_PATH_NAMES,
  endings: REDACT_PATH_ENDINGS,
};

const WORDS = /^[A-Z]?[a-z]{1,15}(?:[-_ A-Z][a-z]{1,15})*$/;
const LONGEST_EMAIL = 254;

/**
 * Whether a secret value is one also where a person wrote it. `required`, as in
 * `?auth=required`, or an email address says something of its own there.
 */
export function isSecretInWords(value: string) {
  const isEmail =
    value.length <= LONGEST_EMAIL && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  return !isEmail && !WORDS.test(value);
}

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
    isListed(key, ALWAYS) ||
    (isListed(key, BY_VALUE) && looksLikeSecret(value)) ||
    JWT.test(value)
  );
}

/**
 * Whether a part of a path is a secret. A path names the page, and most of what
 * looks random in one is an id. So one of the two parts before it has to say so,
 * as in `/reset/<user>/<secret>`.
 */
function isSensitivePart(part: string, before: string[]) {
  return (
    JWT.test(part) ||
    (looksLikeSecret(part) &&
      !SLUG.test(part.replace(/[^A-Za-z0-9]+/g, "-")) &&
      before.some((name) => isListed(normalizeParam(name), IN_PATH)))
  );
}

/** The text as it reads without its percent-encoding, if it has a valid one. */
export function decode(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

type OnSecret = (raw: string, value: string) => void;

const HIDDEN = encodeURIComponent(REDACTED);
const SITE = /^(?:\w+:)?\/\/[^/]*/;

function hideInPath(path: string, onSecret: OnSecret | undefined) {
  const [site = ""] = SITE.exec(path) ?? [];
  // With the marks between them, which JSON may write as `\/`.
  const parts = path.slice(site.length).split(/(\\?\/)/);
  const safe = parts.map((raw, at) => {
    if (raw.length < LEAST_SECRET_LENGTH) return raw;
    const part = decode(raw);
    const before = parts.slice(Math.max(0, at - 4), at);
    // Hidden already, and decoded since.
    if (part !== REDACTED && !isSensitivePart(part, before)) return raw;
    onSecret?.(raw, part);
    return HIDDEN;
  });
  return site + safe.join("");
}

function hideInParam(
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
    return pair.slice(0, at) + HIDDEN;
  }
  const isAddress = nests || (value.includes("/") && !name.includes("/"));
  const nested = isAddress ? hideSecrets(value, onSecret, depth + 1) : value;
  return nested === value
    ? pair
    : pair.slice(0, at) + encodeURIComponent(nested);
}

function hideInPair(
  pair: string,
  onSecret: OnSecret | undefined,
  depth: number,
) {
  const safe = hideInParam(pair, onSecret, depth);
  // The path of the address, or of a route as in `#/invite/<secret>`.
  return /^[^=]*\//.test(safe) ? hideInPath(safe, onSecret) : safe;
}

/**
 * The address with the value of each secret parameter hidden, wherever it
 * stands: in the query, after the `#` as a sign-in returns `#access_token=…`,
 * or in the query of a route, as in `#/reset?token=…`. And with the secret of a
 * one-time link hidden in its path. `onSecret` is told each value, as it is
 * written and as it reads.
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
 * Hide the *values* of sensitive params in a URL and the secrets in its path,
 * and leave everything else as it is written. Done client-side so secrets never
 * leave the host page.
 */
export function redactUrl(rawUrl: string): string {
  return hideSecrets(rawUrl);
}

// An address ends at a space, a quote or an angle bracket, and at the backslash
// that escapes one inside JSON. There, `\u0026` is its `&`, and `\/` may be its
// `/`. The bound keeps a long text within the stack of the expression.
const RUN_OF_TEXT = /[^\s"'`<>\\]+(?:\\(?:u0026|\/)[^\s"'`<>\\]*){0,1000}/g;
const ESCAPED_AND = /(\\u0026|&amp;)/;
// What a sentence puts after an address, and an address seldom ends with.
const AFTER_ADDRESS = ".,;:!)*|";

type Hide = (address: string) => string;

/** `hide` for an address whose `&` is escaped, as JSON and markup write it. */
export const hideEscaped =
  (hide: Hide): Hide =>
  (address) =>
    address.split(ESCAPED_AND).map(hide).join("");

/**
 * The text with the secrets of each address in it hidden, whole or relative, as
 * in `/reset?token=…` or `/invite/…`. `hide` says how, for a caller that knows better.
 */
export function redactAddresses(
  text: string,
  hide: Hide = hideEscaped(redactUrl),
): string {
  let safe = "";
  let kept = 0;
  for (const { 0: run, index } of text.matchAll(RUN_OF_TEXT)) {
    if (!/[?#/]/.test(run)) continue;
    let end = run.length;
    while (AFTER_ADDRESS.includes(run.charAt(end - 1))) end -= 1;
    safe += text.slice(kept, index) + hide(run.slice(0, end));
    kept = index + end;
  }
  return safe + text.slice(kept);
}
