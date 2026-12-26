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

/** Replaces each text it knows by another. */
type Replacer = (known: [from: string, to: string][]) => PageRedactor;

const replaceEach: Replacer = (known) => {
  // The longest first: a secret, or a query, may begin with another one.
  known.sort(([a], [b]) => b.length - a.length);
  return (text) => {
    let safe = text;
    for (const [from, to] of known) safe = safe.replaceAll(from, () => to);
    return safe;
  };
};

/** Says which values are the secret wherever they stand. */
type IsAlone = (value: string) => boolean;

/**
 * Hides the secrets of the addresses it was told of, in whatever repeats them.
 * It remembers the latest ones.
 */
export function createAddressRedactor(replacer = replaceEach) {
  // A path, a query or a fragment as a whole. A short secret is found there
  // only: alone it could be any word of the page.
  const parts = new Map<string, string>();
  const values = new Map<string, string>();
  // Built when it is asked for: a caller may learn many addresses in a row.
  let redact: PageRedactor | null = null;

  /** The address with its secrets hidden, each of which is remembered. */
  function hide(address: string, isAlone: IsAlone = () => true) {
    return hideSecrets(address, (raw, value) => {
      if (value.length < LEAST_SECRET_LENGTH || value === REDACTED) return;
      if (!isAlone(value)) return;
      for (const form of [raw, value]) {
        remember(values, form, REDACTED);
        remember(values, insideJson(form), REDACTED);
        remember(values, encodeURIComponent(form), REDACTED);
      }
      redact = null;
    });
  }

  return {
    hide,
    learn(address: string, isAlone?: IsAlone) {
      for (const part of [/^[^?#]*/, /\?[^#]*/, /#.*/s]) {
        const [text = ""] = part.exec(address) ?? [];
        const safe = hide(text, isAlone);
        if (safe === text) continue;
        remember(parts, text, safe);
        remember(parts, insideJson(text), insideJson(safe));
        redact = null;
      }
    },
    /** Null while no address had a secret. */
    redactor: () =>
      parts.size + values.size > 0
        ? (redact ??= replacer([...parts, ...values]))
        : null,
  };
}

/**
 * Calls `onChange` at each address a window has without a page load, so one that
 * is there for a moment only is not missed.
 */
function watchAddress(view: Window, onChange: () => void) {
  // Not in every browser yet.
  const { navigation } = view as Window & { navigation?: EventTarget };
  if (navigation) {
    navigation.addEventListener("currententrychange", onChange);
    return;
  }
  const { history } = view;
  for (const name of ["pushState", "replaceState"] as const) {
    const original = history[name];
    history[name] = (...args) => {
      // Before it too: a sign-in sets its fragment without the history.
      onChange();
      original.apply(history, args);
      onChange();
    };
  }
}

/**
 * Hides the secrets of the page's address in what a page repeats them in: a
 * link to `#top` once it is made whole, the hidden field of a reset form, a
 * request that reports the visit, an error that names the page. The function
 * it returns reads the address of a window anew, remembers its latest secrets
 * and those it was loaded with, and answers null while there has been none.
 * From its first call on it also learns the addresses between two calls.
 */
export function createPageRedactor(isAlone?: IsAlone) {
  const { learn, redactor } = createAddressRedactor();
  const knownHrefs = new WeakMap<Window, string>();
  const watched = new WeakSet<History>();

  function read(view: Window) {
    const { href } = view.location;
    if (href === knownHrefs.get(view)) return;
    knownHrefs.set(view, href);
    // The site may have taken the secret off its address before we started. And
    // it may have put a `performance` of its own in place, which must not stop us.
    const performance: Partial<Performance> = view.performance;
    const [load] = performance.getEntriesByType?.("navigation") ?? [];
    if (load) learn(load.name, isAlone);
    learn(href, isAlone);
  }

  return (view: Window = window) => {
    // A frame has the same window for each page, and another history.
    if (!watched.has(view.history)) {
      watched.add(view.history);
      watchAddress(view, () => {
        try {
          read(view);
        } catch {
          // Never in the way of the site's own navigation.
        }
      });
    }
    read(view);
    return redactor();
  };
}

/**
 * The value with `redact` applied to each of its texts. The value itself when
 * there is nothing to hide in it.
 */
export function withoutPageSecrets<T>(value: T, redact: PageRedactor | null) {
  if (!redact || value === undefined) return value;
  const json = JSON.stringify(value);
  if (redact(json) === json) return value;
  // Each text on its own: a secret may also read as a name or a number here.
  return JSON.parse(json, (_key, part: unknown) =>
    typeof part === "string" ? redact(part) : part,
  ) as T;
}
