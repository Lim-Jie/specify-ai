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

/** A text to hide, and what stands in for it. */
export type KnownSecret = [from: string, to: string];

type Replacer = (known: KnownSecret[]) => PageRedactor;

const replaceEach: Replacer = (known) => {
  // The longest first: a secret, or a query, may begin with another one.
  known.sort(([a], [b]) => b.length - a.length);
  return (text) => {
    let safe = text;
    for (const [from, to] of known) safe = safe.replaceAll(from, () => to);
    return safe;
  };
};

/** What hides these, or null when there are none. */
export const redactorOf = (known: KnownSecret[]) =>
  known.length > 0 ? replaceEach([...known]) : null;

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

  const known = () => [...parts, ...values];

  return {
    hide,
    known,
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
      parts.size + values.size > 0 ? (redact ??= replacer(known())) : null,
  };
}

// Not in every browser yet, and a site may have a variable of this name.
const isNavigation = (value: unknown): value is EventTarget =>
  Object.prototype.toString.call(value) === "[object Navigation]";

/**
 * Hides the secrets of the page's address in what a page repeats them in: a
 * link to `#top` once it is made whole, the hidden field of a reset form, a
 * request that reports the visit, an error that names the page.
 */
export function createPageRedactor(isAlone?: IsAlone) {
  const { known, learn, redactor } = createAddressRedactor();
  const knownHrefs = new WeakMap<Window, string>();
  const patched = new WeakSet<History>();
  let watched = new WeakSet<History>();
  let watching = new AbortController();

  /** Runs `step`, which reads what a site may have replaced by its own. */
  function attempt(step: () => void) {
    try {
      step();
    } catch {
      // What it would have learned is missed.
    }
  }

  function read(view: Window) {
    const { href } = view.location;
    if (href === knownHrefs.get(view)) return;
    // The site may have taken the secret off its address before we started.
    attempt(() => {
      const [load] = view.performance.getEntriesByType("navigation");
      if (load) learn(load.name, isAlone);
    });
    learn(href, isAlone);
    knownHrefs.set(view, href);
  }

  /** Without the Navigation API: the history as the site calls it. */
  function patch(history: History, onChange: () => void) {
    // Once: another script may have wrapped ours since, so it stays in place.
    if (patched.has(history)) return;
    patched.add(history);
    const learnChange = () => {
      if (watched.has(history)) onChange();
    };
    for (const name of ["pushState", "replaceState"] as const) {
      const original = history[name];
      history[name] = (...args) => {
        // Before it too: a sign-in sets its fragment without the history.
        learnChange();
        original.apply(history, args);
        learnChange();
      };
    }
  }

  return {
    known,
    /**
     * Reads the address of a window anew, and remembers its latest secrets and
     * those it was loaded with. Null while there has been none.
     */
    redactor(view: Window = window) {
      read(view);
      return redactor();
    },
    /**
     * Learns every address the window has from now on, so one that is there for
     * a moment only is not missed.
     */
    watch(view: Window = window) {
      attempt(() => {
        // A frame has the same window for each page, and another history.
        const { history } = view;
        if (watched.has(history)) return;
        watched.add(history);
        const onChange = () => attempt(() => read(view));
        onChange();
        const { navigation } = view as Window & { navigation?: unknown };
        if (isNavigation(navigation)) {
          navigation.addEventListener("currententrychange", onChange, {
            signal: watching.signal,
          });
        } else patch(history, onChange);
      });
    },
    /** Ends every `watch`. What was learned stays. */
    stop() {
      watching.abort();
      watching = new AbortController();
      watched = new WeakSet();
    },
  };
}

/** Both, one after the other, where either may have nothing to hide. */
export function joinRedactors(
  first: PageRedactor | null,
  second: PageRedactor | null,
): PageRedactor | null {
  if (!first || !second) return first ?? second;
  return (text) => second(first(text));
}

/**
 * The value with `redact` applied to each of its texts. The value itself when
 * there is nothing to hide in it. `apply` is for a caller that leaves some of
 * them, or parts of them, as they are.
 */
export function withoutPageSecrets<T>(
  value: T,
  redact: PageRedactor | null,
  apply?: (text: string, name: string) => string,
) {
  if (!redact || value === undefined) return value;
  const json = JSON.stringify(value);
  if (redact(json) === json) return value;
  // Each text on its own: a secret may also read as a name or a number here.
  return JSON.parse(json, (name, part: unknown) => {
    if (typeof part !== "string") return part;
    return apply ? apply(part, name) : redact(part);
  }) as T;
}
