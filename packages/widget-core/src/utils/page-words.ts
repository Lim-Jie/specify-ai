import { createPageRedactor } from "../diagnostics/page-redactor.js";
import { isSecretInWords } from "../diagnostics/redact.js";

// What a page shows may repeat the secret of its address, as the code of an
// invite does. A comment on it leaves with the address hidden, so nobody after
// the Widget can tell what else to hide.

const readRedactor = /* @__PURE__ */ createPageRedactor(isSecretInWords);

/** From here on every address the page has is known to `hidePageSecrets`. */
export function watchPageAddress() {
  readRedactor();
}

/**
 * The text of a page without the secrets of its address. `element` is where it
 * was read, when that may be in a frame.
 */
export function hidePageSecrets(text: string, element?: Element) {
  const view = element?.ownerDocument.defaultView ?? window;
  return readRedactor(view)?.(text) ?? text;
}

/** An attribute to find the element by, or null when it repeats such a secret. */
export function readStableAttribute(element: Element, name: string) {
  const value = element.getAttribute(name);
  return value && hidePageSecrets(value, element) === value ? value : null;
}
