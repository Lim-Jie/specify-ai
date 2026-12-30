import {
  decryptWithKey,
  encryptWithKey,
  loadHexKeyFromEnv,
} from "@/utils/crypto/aes-gcm";

// Read on every call, never at module load, so an instance without the key
// still boots.
const loadKey = () => loadHexKeyFromEnv("VOICE_TOKEN_ENCRYPTION_KEY");

/** Encrypts an Organization's keys and tokens at rest (AES-256-GCM). */
export const aiKeyCipher = {
  encrypt: (plain: string) => encryptWithKey(plain, loadKey()),
  decrypt: (payload: string) => decryptWithKey(payload, loadKey()),
};

/** Whether this instance can store a key: the encryption key is set. */
export function isAiKeyStorageConfigured(): boolean {
  try {
    loadKey();
    return true;
  } catch {
    return false;
  }
}

/** False once the encryption key has changed: it must be entered again. */
export function isAiKeyReadable(ciphertext: string): boolean {
  try {
    aiKeyCipher.decrypt(ciphertext);
    return true;
  } catch {
    return false;
  }
}
