import { isCloud } from "@/utils/environment/env";
import {
  decryptWithKey,
  encryptWithKey,
  loadHexKeyFromEnv,
} from "@/utils/crypto/aes-gcm";

const SLACK_KEY = "SLACK_TOKEN_ENCRYPTION_KEY";
// The key that a self-hosted server already has for the secrets it stores.
const SHARED_KEY = "VOICE_TOKEN_ENCRYPTION_KEY";

// The cloud must not start without its own key; elsewhere a key is read on use.
if (isCloud()) loadHexKeyFromEnv(SLACK_KEY);

function keysInUse(): string[] {
  return [SLACK_KEY, SHARED_KEY].filter((name) => process.env[name]);
}

export function encryptSlackToken(plain: string): string {
  return encryptWithKey(plain, loadHexKeyFromEnv(keysInUse()[0] ?? SLACK_KEY));
}

/**
 * Reads a token with whichever key is set and fits it: a token stored before
 * the server got a key of its own for Slack stays readable. The cipher is
 * authenticated, so a key that is not the right one fails and never returns a
 * wrong token.
 */
export function decryptSlackToken(payload: string): string {
  const [first = SLACK_KEY, second] = keysInUse();
  try {
    return decryptWithKey(payload, loadHexKeyFromEnv(first));
  } catch (error) {
    if (!second) throw error;
    return decryptWithKey(payload, loadHexKeyFromEnv(second));
  }
}

/** False once the key is gone, or is no longer the one that was used. */
export function isSlackTokenReadable(payload: string): boolean {
  try {
    decryptSlackToken(payload);
    return true;
  } catch {
    return false;
  }
}

/** Whether this server can store a token: a usable encryption key is set. */
export function isSlackTokenStorageConfigured(): boolean {
  try {
    loadHexKeyFromEnv(keysInUse()[0] ?? SLACK_KEY);
    return true;
  } catch {
    return false;
  }
}
