import {
  createAddressRedactor,
  createPageRedactor,
  isSecretInWords,
  redactAddresses,
  redactUrl,
} from "@workspace/widget-core";
import type { PageRedactor } from "@workspace/widget-core";

// Hides the secrets of page addresses in a Recording: those of the page and its
// frames, and those a link to another page holds.

const readPage = createPageRedactor();
// Apart from the page's own, which any number of links must not push out.
const links = createAddressRedactor();

/** Learns the addresses of a frame, from now on. */
export function learnFrame(view: Window) {
  readPage(view);
}

/** An attribute without the secrets of the addresses in it. Remembers them. */
export function hideInLinks(value: string) {
  return redactAddresses(value, (address) => {
    const safe = redactUrl(address);
    // It may well name an email address, or a word that the page needs.
    if (safe !== address) links.learn(address, isSecretInWords);
    return safe;
  });
}

/** Hides every secret known by now, or null when there is none. */
export function readSecrets(): PageRedactor | null {
  const page = readPage();
  const link = links.redactor();
  return page && link ? (text) => link(page(text)) : (page ?? link);
}
