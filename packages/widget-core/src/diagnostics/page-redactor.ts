import { hideSecrets, looksLikeSecret, REDACTED } from "./redact.js";

/** What hides the secrets of the page's address in a text. */
export type PageRedactor = (text: string) => string;

const insideJson = (text: string) => JSON.stringify(text).slice(1, -1);

/**
 * Hides the secrets of the page's address in what a page repeats them in: a
 * link to `#top` once it is made whole, the hidden field of a reset form, a
 * request that reports the visit, an error that names the page. The function
 * it returns reads the address anew, and answers null while the page has had
 * no secret.
 */
export function createPageRedactor() {
  // A query or a fragment as a whole, replaced before any value on its own. A
  // short secret is found there only: alone it could be any word of the page.
  const parts = new Map<string, string>();
  const values = new Map<string, string>();
  let known: string | undefined;

  function learn(address: string) {
    for (const part of [/\?[^#]*/, /#.*/s]) {
      const [text = ""] = part.exec(address) ?? [];
      const safe = hideSecrets(text, (raw, value) => {
        if (!looksLikeSecret(value) || value === REDACTED) return;
        for (const form of [raw, value]) {
          values.set(form, REDACTED);
          values.set(insideJson(form), REDACTED);
          values.set(encodeURIComponent(form), REDACTED);
        }
      });
      if (safe === text) continue;
      parts.set(text, safe);
      parts.set(insideJson(text), insideJson(safe));
    }
  }

  const redact: PageRedactor = (text) => {
    let safe = text;
    for (const [from, to] of [...parts, ...values]) {
      safe = safe.replaceAll(from, () => to);
    }
    return safe;
  };

  // The site may have taken the secret off its address before we started.
  const [load] = performance.getEntriesByType("navigation");
  if (load) learn(load.name);

  return () => {
    const { href } = window.location;
    if (href !== known) {
      known = href;
      learn(href);
    }
    return parts.size > 0 ? redact : null;
  };
}
