import { URL_PARAM_ACCESS } from "@workspace/widget-core";

/** The address that asks for a PIN on the site of a Project. */
export function getSpecifyUrl(siteUrl: string) {
  return `${siteUrl}/?${URL_PARAM_ACCESS}`;
}

/** What a User sends to somebody they added. */
export function buildSpecifyInvite(siteUrl: string, pin: string) {
  return `Open ${getSpecifyUrl(siteUrl)}\nYour PIN: ${pin}`;
}
