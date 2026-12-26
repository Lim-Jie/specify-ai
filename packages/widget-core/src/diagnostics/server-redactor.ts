import {
  createAddressRedactor,
  type PageRedactor,
  withoutPageSecrets,
} from "./page-redactor.js";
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
 * What a machine wrote down of a page, which names other addresses too: without
 * the secrets of each of them, and without those `redact` knows.
 */
export function withoutSecretsInLog<T>(value: T, redact: PageRedactor | null) {
  return withoutPageSecrets(withoutPageSecrets(value, redactAddresses), redact);
}

// From the first slash to the query or the fragment, so that what stands before
// an address in a sentence is no part of it.
const pathOf = (address: string) => /^[^/?#]*([^?#]*)/.exec(address)?.[1] ?? "";

/**
 * What people wrote about a page: without the secrets of its address, whole or
 * relative, and without what repeats them. The page's own address may be hidden
 * already, and a link to another page stays as they wrote it.
 */
export function withoutSecretsInWords<T>(value: T, pageUrl?: string | null) {
  if (!pageUrl || !holdsSecret(pageUrl)) return value;
  const path = pathOf(pageUrl);
  const secrets = createServerRedactor();
  secrets.learn(pageUrl, isSecretInWords);
  return withoutPageSecrets(
    withoutPageSecrets(value, (text) =>
      redactAddresses(text, (address) => path.endsWith(pathOf(address))),
    ),
    secrets.redactor(),
  );
}
