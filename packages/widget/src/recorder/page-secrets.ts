import {
  createAddressRedactor,
  createPageRedactor,
  hideEscaped,
  isSecretInWords,
  joinRedactors,
  redactAddresses,
  replaceEach,
  withoutPageSecrets,
} from "@workspace/widget-core";
import type { KnownSecret, PageRedactor } from "@workspace/widget-core";

// Hides the secrets of page addresses in a Recording: those of the page and its
// frames, and those a link to another page holds.

const pages = createPageRedactor();
// Apart from the page's own, which any number of links must not push out.
const links = createAddressRedactor();
let readEarlier: (() => PageRedactor | null) | undefined;

/**
 * Learns every address of the page from now on, until the function it returns is
 * called. `earlier` answers with what hides the secrets of those it had before.
 */
export function watchPage(earlier?: () => PageRedactor | null) {
  readEarlier = earlier;
  pages.watch();
  return pages.stop;
}

/** The same for a frame of the page. */
export const watchFrame = (view: Window) => pages.watch(view);

/** Every secret known by now, for a page that sends the Recording later. */
export const knownSecrets = () => [...pages.known(), ...links.known()];

const learnLink = hideEscaped((address) =>
  // A parameter of a link may hold an email address or a plain word, which the
  // texts of the page need.
  links.hide(address, isSecretInWords),
);

/**
 * An attribute without the secrets of the addresses in it. With `learns`, what
 * repeats them is hidden too from now on.
 */
export const hideInAttribute = (value: string, learns: boolean) =>
  redactAddresses(value, learns ? learnLink : undefined);

// What a replay loads, such as an image that a link names too. Its address has
// to stay whole.
const LOADED = /^(src|srcset|poster|background)$/;
const LOADED_BY_STYLE = /(url\([^()]*\))/;

/**
 * Events without what repeats a secret known by now. A page may show one before
 * the link or the address that has it, so they are hidden once more before they
 * leave. `earlier` are the secrets known to the pages before this one.
 */
export function hideKnownSecrets<T>(events: T, earlier: KnownSecret[] = []) {
  const hideInPage = joinRedactors(readEarlier?.() ?? null, pages.redactor());
  const safe = withoutPageSecrets(events, hideInPage);
  const hideLinked = joinRedactors(
    links.redactor(),
    earlier.length > 0 ? replaceEach(earlier) : null,
  );
  if (!hideLinked) return safe;
  return withoutPageSecrets(safe, hideLinked, (text, name) =>
    LOADED.test(name)
      ? text
      : text
          .split(LOADED_BY_STYLE)
          .map((part, at) => (at % 2 ? part : hideLinked(part)))
          .join(""),
  );
}
