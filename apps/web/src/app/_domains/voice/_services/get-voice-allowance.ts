import { prisma } from "@workspace/db";
import {
  decideVoiceAllowance,
  type VoiceAllowance,
} from "../_helpers/decide-voice-allowance";
import { readPlanUsage } from "../_helpers/read-plan-usage";
import { startOfUtcDay } from "../_helpers/start-of-utc-day";
import {
  VOICE_SETTINGS_DEFAULTS,
  VOICE_SETTINGS_ID,
} from "../_helpers/voice-settings-defaults";
import { getAiConnectionInUse } from "./get-ai-connection-in-use";
import { getUsageLimitStatus } from "./get-usage-limit-status";

/**
 * Whether a Project of this Organization may run another turn: the instance's
 * limits count every Project together, the Organization's only its own.
 */
export async function getVoiceAllowance(
  { organizationId }: { organizationId: string },
  db: Pick<
    typeof prisma,
    "voiceSettings" | "voiceUsage" | "usageSettings" | "organization"
  > = prisma,
): Promise<VoiceAllowance> {
  const now = new Date();
  const [settings, turnsToday, usageLimit, connection] = await Promise.all([
    db.voiceSettings.findUnique({
      where: { id: VOICE_SETTINGS_ID },
      select: { dailyTurnLimit: true, planUsage: true },
    }),
    db.voiceUsage.count({ where: { createdAt: { gte: startOfUtcDay(now) } } }),
    getUsageLimitStatus({ organizationId }, db),
    getAiConnectionInUse({ organizationId }, db),
  ]);

  return decideVoiceAllowance({
    dailyTurnLimit: settings
      ? settings.dailyTurnLimit
      : VOICE_SETTINGS_DEFAULTS.dailyTurnLimit,
    turnsToday,
    // Claude's plan holds back only who runs on it: an Organization with a key
    // or another plan answers even while that one is full.
    planUsage:
      connection?.kind === "subscription" && connection.provider === "anthropic"
        ? readPlanUsage(settings?.planUsage)
        : null,
    usageLimit,
    now,
  });
}

export type GetVoiceAllowanceOutput = Awaited<
  ReturnType<typeof getVoiceAllowance>
>;
