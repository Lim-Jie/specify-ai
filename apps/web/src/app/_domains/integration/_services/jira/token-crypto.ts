import {
  decryptWithKey,
  encryptWithKey,
  loadHexKeyFromEnv,
} from "@/utils/crypto/aes-gcm";
import { isCloud } from "@/utils/environment/env";

// Jira keeps its own encryption key so rotating one Tracker's key never forces
// re-encrypting another's. See ADR 0003.
const OWN_KEY = "JIRA_TOKEN_ENCRYPTION_KEY";
// The key both local setups create, so a server with no Jira settings at all
// can still store a pasted token.
const SHARED_KEY = "VOICE_TOKEN_ENCRYPTION_KEY";

// The cloud refuses to start without its own key; every other server reads its
// keys on use.
if (isCloud()) loadHexKeyFromEnv(OWN_KEY);

const listSetKeys = () =>
  [OWN_KEY, SHARED_KEY].filter((name) => Boolean(process.env[name]));

export function encryptToken(plain: string): string {
  const [name = OWN_KEY] = listSetKeys();
  return encryptWithKey(plain, loadHexKeyFromEnv(name));
}

/**
 * Tries every key that is set: a row stored under the shared key must stay
 * readable once the Jira key is added. A wrong key never decrypts to a wrong
 * token, because the payload is authenticated.
 */
export function decryptToken(payload: string): string {
  const [name = OWN_KEY, ...otherNames] = listSetKeys();
  try {
    return decryptWithKey(payload, loadHexKeyFromEnv(name));
  } catch (error) {
    for (const otherName of otherNames) {
      try {
        return decryptWithKey(payload, loadHexKeyFromEnv(otherName));
      } catch {
        // The first key's failure is the one to report.
      }
    }
    throw error;
  }
}

export function isJiraTokenReadable(payload: string): boolean {
  try {
    decryptToken(payload);
    return true;
  } catch {
    return false;
  }
}

/** What to set before this server can store a token, or null when it can. */
export function getJiraTokenStorageProblem(): string | null {
  const [name] = listSetKeys();
  if (!name) {
    return `Set ${OWN_KEY} or ${SHARED_KEY} in the environment of this server, then restart it. It encrypts the saved token.`;
  }
  try {
    loadHexKeyFromEnv(name);
    return null;
  } catch {
    return `${name} is not a valid key. Set it to 64 hexadecimal characters, then restart this server.`;
  }
}
