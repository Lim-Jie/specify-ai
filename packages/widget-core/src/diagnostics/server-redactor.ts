import { createAddressRedactor, type PageRedactor } from "./page-redactor.js";
import { redactAddresses, redactUrl } from "./redact.js";
import { replaceTexts } from "./replace-texts.js";

// The rule for page addresses is the Widget's own. This is what a server adds
// to it: it reads what anyone sent, what people wrote, and what was hidden
// before it.

/** `createAddressRedactor` for texts and addresses that anyone may have sent. */
export const createServerRedactor = () => createAddressRedactor(replaceTexts);

/** Whether an address has a secret, whole or hidden already. */
export function holdsSecret(address: string) {
  // The bracket is encoded once more for each address it stands in.
  const isHidden = /(?:\[|%(?:25)*5B)redacted/i.test(address);
  return isHidden || redactUrl(address) !== address;
}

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

/**
 * The value with `map` applied to each of its texts, which is told the name the
 * text stands under. The value itself when that changes none.
 */
export function mapTexts<T>(
  value: T,
  map: (text: string, key: string) => string,
  key = "",
): T {
  if (typeof value === "string") return map(value, key) as typeof value;
  if (typeof value !== "object" || value === null) return value;
  if (Array.isArray(value)) {
    const items: unknown[] = value;
    const safe = items.map((item) => mapTexts(item, map, key));
    const isSame = safe.every((item, at) => item === items[at]);
    return isSame ? value : (safe as typeof value);
  }
  const parts: [name: string, part: unknown][] = Object.entries(value);
  const safe = parts.map(([name, part]) => mapTexts(part, map, name));
  const isSame = safe.every((part, at) => part === parts[at]?.[1]);
  return isSame
    ? value
    : (Object.fromEntries(
        parts.map(([name], at) => [name, safe[at]]),
      ) as typeof value);
}

/**
 * What a machine wrote down of a page, which names other addresses too: without
 * the secrets of each of them, and without those `redact` knows.
 */
export function withoutSecretsInLog<T>(value: T, redact: PageRedactor | null) {
  return mapTexts(value, (text) => {
    const safe = redactAddresses(text);
    return redact?.(safe) ?? safe;
  });
}

function decode(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/**
 * The site and the path of an address, as they are the same for each way people
 * write it. What stands before it in a sentence is no part of it.
 */
function pathOf(address: string) {
  const [text = ""] = address.split(/[?#]/, 1);
  const site = text.lastIndexOf("//");
  const path = site === -1 ? /\/.*/s.exec(text)?.[0] : text.slice(site);
  return decode(path ?? "")
    .toLowerCase()
    .replace(/^\/\/www\./, "//")
    .replace(/\/$/, "");
}

// What people write right after an address: a word in letters it does not have,
// the next cell of a table, or in Markdown the address of the link.
const GLUED = /((?:[^\x21-\x7e]|\||\]\()[^?#&]*)/;

/**
 * What people wrote about a page: without the secrets of its address, whole or
 * relative, and without what repeats them. The page's own address may be hidden
 * already, and a link to another page stays as they wrote it.
 */
export function withoutSecretsInWords<T>(value: T, pageUrl?: string | null) {
  if (!pageUrl || !holdsSecret(pageUrl)) return value;
  const secrets = createServerRedactor();
  secrets.learn(pageUrl, isSecretInWords);
  const redact = secrets.redactor();

  const path = pathOf(pageUrl);
  const hide = (address: string) => {
    const isPage = path.endsWith(pathOf(address));
    // Or another site passes it on, as the link in an email does.
    const query = decode(address.slice(address.search(/[?#]/))).toLowerCase();
    if (!isPage && !query.includes(path)) return address;
    // The odd ones are what is glued to it.
    return address
      .split(GLUED)
      .map((part, at) => (at % 2 === 1 ? part : redactUrl(part)))
      .join("");
  };
  return mapTexts(value, (text) =>
    // The secrets we know go first, whatever letters they have.
    redactAddresses(redact?.(text) ?? text, hide),
  );
}
