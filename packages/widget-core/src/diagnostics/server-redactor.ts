import { createAddressRedactor, type PageRedactor } from "./page-redactor.js";
import {
  decode,
  isSecretInWords,
  redactAddresses,
  redactUrl,
} from "./redact.js";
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

type MapText = (text: string, name: string) => string;

/** `mapName` for each name of an object, where two may become the same one. */
function mapNames(names: string[], mapName: (name: string) => string) {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const safe = mapName(name);
    const count = (seen.get(safe) ?? 0) + 1;
    seen.set(safe, count);
    return count === 1 ? safe : `${safe} (${count})`;
  });
}

/**
 * The value with `map` applied to each of its texts, which is told the name the
 * text stands under. The value itself when that changes none. `mapName` is for
 * names that anyone may choose: they stay as they are without it.
 */
export function mapTexts<T>(
  value: T,
  map: MapText,
  mapName?: (name: string) => string,
  name = "",
): T {
  if (typeof value === "string") return map(value, name) as typeof value;
  if (typeof value !== "object" || value === null) return value;
  if (Array.isArray(value)) {
    const items: unknown[] = value;
    const safe = items.map((item) => mapTexts(item, map, mapName, name));
    const isSame = safe.every((item, at) => item === items[at]);
    return isSame ? value : (safe as typeof value);
  }
  const names = Object.keys(value);
  const parts: unknown[] = Object.values(value);
  const safeNames = mapName ? mapNames(names, mapName) : names;
  const safe = parts.map((part, at) => mapTexts(part, map, mapName, names[at]));
  const isSame = names.every(
    (own, at) => own === safeNames[at] && parts[at] === safe[at],
  );
  return isSame
    ? value
    : (Object.fromEntries(
        safeNames.map((own, at) => [own, safe[at]]),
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

  // The page's own path may hold the secret, so paths are compared without it.
  const path = pathOf(redactUrl(pageUrl));
  const hideInAddress = (address: string) => {
    const safe = address
      .split(GLUED)
      .map((part) => redactUrl(part))
      .join("");
    const isPage = path.endsWith(pathOf(safe));
    // Or another site passes it on, as the link in an email does.
    const [, query = ""] = /[?#](.*)/s.exec(safe) ?? [];
    return isPage || decode(query).toLowerCase().includes(path)
      ? safe
      : address;
  };
  const hide = (text: string) =>
    // The secrets we know go first, whatever letters they have.
    redactAddresses(redact?.(text) ?? text, hideInAddress);
  return mapTexts(value, hide, hide);
}
