import {
  decryptWithKey,
  encryptWithKey,
  loadHexKeyFromEnv,
} from "@/utils/crypto/aes-gcm";

// Read on every call, never at module load, so an instance without the key
// still boots.
const loadKey = () => loadHexKeyFromEnv("VOICE_TOKEN_ENCRYPTION_KEY");

/** Encrypts an Organization's Anthropic API key at rest (AES-256-GCM). */
export const anthropicKeyCipher = {
  encrypt: (plain: string) => encryptWithKey(plain, loadKey()),
  decrypt: (payload: string) => decryptWithKey(payload, loadKey()),
};

/** Whether this instance can store a key: the encryption key is set. */
export function isAnthropicKeyStorageConfigured(): boolean {
  try {
    loadKey();
    return true;
  } catch {
    return false;
  }
}
