import {
  readEffort,
  readPlanUsage,
  VOICE_SETTINGS_DEFAULTS,
  VOICE_SETTINGS_ID,
} from "@/app/_domains/voice";
import {
  claudeTokenCipher,
  isClaudeTokenStorageConfigured,
} from "@/app/_domains/voice/_services/claude-token-crypto";
import { getLivekitConfig } from "@/server/livekit/livekit-config";
import { prisma } from "@workspace/db";

/** The instance's settings. The token never leaves this function. */
export async function getVoiceSettings(db: typeof prisma = prisma) {
  const settings = await db.voiceSettings.findUnique({
    where: { id: VOICE_SETTINGS_ID },
  });

  return {
    token: settings?.claudeTokenCiphertext
      ? {
          lastFour: settings.claudeTokenLastFour,
          setAt: settings.claudeTokenSetAt,
          isReadable: isReadable(settings.claudeTokenCiphertext),
        }
      : null,
    canStoreToken: isClaudeTokenStorageConfigured(),
    isVoiceServerConfigured:
      getLivekitConfig() !== null && Boolean(process.env.VOICE_SERVICE_SECRET),
    model: settings?.model ?? VOICE_SETTINGS_DEFAULTS.model,
    effort: readEffort(settings?.effort),
    dailyTurnLimit: settings
      ? settings.dailyTurnLimit
      : VOICE_SETTINGS_DEFAULTS.dailyTurnLimit,
    planUsage: readPlanUsage(settings?.planUsage),
    planUsageAt: settings?.planUsageAt ?? null,
  };
}

export type GetVoiceSettingsOutput = Awaited<
  ReturnType<typeof getVoiceSettings>
>;

// False once the encryption key has changed: the token must be pasted again.
function isReadable(ciphertext: string): boolean {
  try {
    claudeTokenCipher.decrypt(ciphertext);
    return true;
  } catch {
    return false;
  }
}
