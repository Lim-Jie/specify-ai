import { PRODUCT_ORIGIN } from "@/app/_constants/app";
import { isLocalhostOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";

/**
 * The address of the dashboard that a guide shows. A dashboard in development
 * shows the product's, since no customer ever sees one on localhost.
 */
export function getGuideOrigin(instanceOrigin: string) {
  return instanceOrigin === "" || isLocalhostOrigin(instanceOrigin)
    ? PRODUCT_ORIGIN
    : instanceOrigin;
}

/** The same for the address of the voice server, or null when there is none. */
export function getGuideVoiceAddress(publicUrl: string | null) {
  if (!publicUrl) return null;
  return isLocalhostOrigin(publicUrl)
    ? PRODUCT_ORIGIN.replace("https://", "wss://*.")
    : publicUrl;
}
