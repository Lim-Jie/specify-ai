import { URL_PARAM_ACCESS } from "@workspace/widget-core";

/** The address that asks for a PIN on the site of a Project. */
export function getSpecifyUrl(domain: string) {
  // The port of a site on localhost is not ours to know. 3000 is the usual one.
  const origin =
    domain === "localhost" ? "http://localhost:3000" : `https://${domain}`;
  return `${origin}/?${URL_PARAM_ACCESS}`;
}

/** What a User sends to somebody they added. */
export function buildSpecifyInvite(domain: string, pin: string) {
  return `Open ${getSpecifyUrl(domain)}\nYour PIN: ${pin}`;
}
