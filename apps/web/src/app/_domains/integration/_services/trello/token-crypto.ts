import {
  decryptWithKey,
  encryptWithKey,
  loadHexKeyFromEnv,
} from "@/utils/crypto/aes-gcm";
import { isCloud } from "@/utils/environment/env";
import { IntegrationConfigurationError } from "../integration-configuration-error";

// Trello keeps its own encryption key so rotating one Tracker's key never
// forces re-encrypting another's. See ADR 0003.
const TRELLO_KEY = "TRELLO_TOKEN_ENCRYPTION_KEY";
// What a server without that key uses: both local setups create this one.
const SHARED_KEY = "VOICE_TOKEN_ENCRYPTION_KEY";

// The cloud has a dedicated key, and must not start without it.
if (isCloud()) loadHexKeyFromEnv(TRELLO_KEY);

/** The keys this server has, the one new tokens are encrypted with first. */
function loadKeys() {
  return [TRELLO_KEY, SHARED_KEY]
    .filter((name) => process.env[name])
    .map(loadHexKeyFromEnv);
}

export function encryptToken(plain: string): string {
  const [key] = loadKeys();
  if (!key) {
    throw new IntegrationConfigurationError(
      `Set ${SHARED_KEY} or ${TRELLO_KEY} to store a Trello connection.`,
    );
  }
  return encryptWithKey(plain, key);
}

export function decryptToken(payload: string): string {
  // A token stored before the server got its dedicated key opens with the
  // other one. The cipher is authenticated, so a wrong key always throws.
  for (const key of loadKeys()) {
    try {
      return decryptWithKey(payload, key);
    } catch {
      continue;
    }
  }
  throw new IntegrationConfigurationError(
    `The stored Trello connection cannot be read: ${TRELLO_KEY} or ${SHARED_KEY} is missing or has changed.`,
  );
}

/** Whether this server can store a Trello connection: a valid key is set. */
export function isTrelloTokenStorageConfigured(): boolean {
  try {
    return loadKeys().length > 0;
  } catch (error) {
    // Set, but not to 32 bytes of hex. The error names the variable only.
    console.error("[trello] an encryption key is malformed", error);
    return false;
  }
}
