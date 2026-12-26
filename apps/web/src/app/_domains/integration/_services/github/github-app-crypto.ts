import {
  decryptWithKey,
  encryptWithKey,
  loadHexKeyFromEnv,
} from "@/utils/crypto/aes-gcm";
import { z } from "zod";

const GitHubAppSecrets = z.object({
  privateKey: z.string().min(1),
  clientSecret: z.string().min(1),
  webhookSecret: z.string().min(1).nullable(),
});

type GitHubAppSecrets = z.infer<typeof GitHubAppSecrets>;

// The key that already encrypts provider keys on this server, so one setting
// covers both. Read on every call, never at module load.
const loadKey = () => loadHexKeyFromEnv("VOICE_TOKEN_ENCRYPTION_KEY");

export function encryptGitHubAppSecrets(secrets: GitHubAppSecrets): string {
  return encryptWithKey(JSON.stringify(secrets), loadKey());
}

/** Null when the encryption key is gone or is no longer the one used. */
export function decryptGitHubAppSecrets(
  ciphertext: string,
): GitHubAppSecrets | null {
  try {
    return GitHubAppSecrets.parse(
      JSON.parse(decryptWithKey(ciphertext, loadKey())),
    );
  } catch {
    return null;
  }
}

/** Whether this server can store an App: the encryption key is set. */
export function isGitHubAppStorageConfigured(): boolean {
  try {
    loadKey();
    return true;
  } catch {
    return false;
  }
}
