import { isCloud } from "@/utils/environment/env";
import {
  decryptWithKey,
  encryptWithKey,
  loadHexKeyFromEnv,
} from "@/utils/crypto/aes-gcm";
import { IntegrationConfigurationError } from "../integration-configuration-error";

const OWN_KEY = "LINEAR_TOKEN_ENCRYPTION_KEY";
// Every local setup and the Docker setup create this one, which already
// encrypts the other keys people paste.
const SHARED_KEY = "VOICE_TOKEN_ENCRYPTION_KEY";

// The cloud fails at start-up without its own key; other servers load theirs on use.
if (isCloud()) loadHexKeyFromEnv(OWN_KEY);

// A key that is set but malformed throws rather than letting the next one in.
function loadKeys(): Buffer[] {
  return [OWN_KEY, SHARED_KEY]
    .filter((name) => process.env[name])
    .map(loadHexKeyFromEnv);
}

export function encryptToken(plain: string): string {
  const [key] = loadKeys();
  if (!key) {
    throw new IntegrationConfigurationError(
      `Set ${OWN_KEY} or ${SHARED_KEY} before Linear is connected.`,
    );
  }
  return encryptWithKey(plain, key);
}

/**
 * Tries every key that is set: a token stored under the shared key stays
 * readable once Linear gets a key of its own. The cipher authenticates what it
 * reads, so the wrong key fails rather than answering something else.
 */
export function decryptToken(payload: string): string {
  for (const key of loadKeys()) {
    try {
      return decryptWithKey(payload, key);
    } catch {
      // Not the key it was stored with: the next one is tried.
    }
  }
  throw new IntegrationConfigurationError(
    `The stored Linear token cannot be read: neither ${OWN_KEY} nor ${SHARED_KEY} is the key it was stored with.`,
  );
}

/** Whether this server can store a token: an encryption key is set. */
export function isTokenStorageConfigured(): boolean {
  try {
    return loadKeys().length > 0;
  } catch {
    return false;
  }
}
