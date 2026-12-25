import { hideSecrets, LEAST_SECRET_LENGTH, REDACTED } from "./redact.js";

/** What hides the secrets of the page's address in a text. */
export type PageRedactor = (text: string) => string;

// A map or a filter may write itself in the address many times a second, and
// every text is searched for all we remember.
const MAX_REMEMBERED = 200;

const insideJson = (text: string) => JSON.stringify(text).slice(1, -1);

function remember(texts: Map<string, string>, from: string, to: string) {
  // The latest last, also when it was there already.
  texts.delete(from);
  texts.set(from, to);
  const [oldest] = texts.keys();
  if (oldest && texts.size > MAX_REMEMBERED) texts.delete(oldest);
}

/**
 * Hides the secrets of the page's address in what a page repeats them in: a
 * link to `#top` once it is made whole, the hidden field of a reset form, a
 * request that reports the visit, an error that names the page. The function
 * it returns reads the address of a window anew, remembers its latest secrets
 * and those it was loaded with, and answers null while there has been none.
 */
export function createPageRedactor() {
  // A query or a fragment as a whole. A short secret is found there only: alone
  // it could be any word of the page.
  const parts = new Map<string, string>();
  const values = new Map<string, string>();
  // The longest first: a secret, or a query, may begin with another one.
  let known: [from: string, to: string][] = [];
  let knownHref: string | undefined;

  function learn(address: string) {
    for (const part of [/\?[^#]*/, /#.*/s]) {
      const [text = ""] = part.exec(address) ?? [];
      const safe = hideSecrets(text, (raw, value) => {
        if (value.length < LEAST_SECRET_LENGTH || value === REDACTED) return;
        for (const form of [raw, value]) {
          remember(values, form, REDACTED);
          remember(values, insideJson(form), REDACTED);
          remember(values, encodeURIComponent(form), REDACTED);
        }
      });
      if (safe === text) continue;
      remember(parts, text, safe);
      remember(parts, insideJson(text), insideJson(safe));
    }
  }

  const redact: PageRedactor = (text) => {
    let safe = text;
    for (const [from, to] of known) safe = safe.replaceAll(from, () => to);
    return safe;
  };

  return (view: Window = window) => {
    const { href } = view.location;
    if (href !== knownHref) {
      knownHref = href;
      // The site may have taken the secret off its address before we started.
      const [load] = view.performance.getEntriesByType("navigation");
      if (load) learn(load.name);
      learn(href);
      known = [...parts, ...values].sort(([a], [b]) => b.length - a.length);
    }
    return known.length > 0 ? redact : null;
  };
}
