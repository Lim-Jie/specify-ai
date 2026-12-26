import {
  createPageRedactor,
  joinRedactors,
  redactorOf,
} from "../diagnostics/page-redactor.js";
import type { KnownSecret } from "../diagnostics/page-redactor.js";
import { isSecretInWords } from "../diagnostics/redact.js";

// What a page shows may repeat the secret of its address, as the code of an
// invite does. A comment on it leaves with the address hidden, so nobody after
// the Widget can tell what else to hide.

const page = /* @__PURE__ */ createPageRedactor(isSecretInWords);

let readEarlier: (() => KnownSecret[]) | undefined;

/**
 * From here on every address the page has is known to `hidePageSecrets`, until
 * the function it returns is called. A script that comes to the page later
 * passes `readPageSecrets` of the one that was there before it.
 */
export function watchPageAddress(earlier?: () => KnownSecret[]) {
  readEarlier = earlier;
  page.watch();
  return page.stop;
}

/** The secrets known by now, for a script that comes to the page later. */
export function readPageSecrets() {
  // Reads the address as it is now.
  page.redactor();
  return page.known();
}

/** What hides the secrets known by now, or null when there is none. */
export const readPageRedactor = () =>
  joinRedactors(redactorOf(readEarlier?.() ?? []), page.redactor());

/**
 * The text of a page without the secrets of its address. `element` is where it
 * was read, when that may be in a frame.
 */
export function hidePageSecrets(text: string, element?: Element) {
  const view = element?.ownerDocument.defaultView;
  // A frame may repeat the secrets of the page around it too.
  if (view) page.redactor(view);
  return readPageRedactor()?.(text) ?? text;
}

/** An attribute to find the element by, or null when it repeats such a secret. */
export function readAttributeWithoutSecret(element: Element, name: string) {
  const value = element.getAttribute(name);
  return value && hidePageSecrets(value, element) === value ? value : null;
}
