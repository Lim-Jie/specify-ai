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

/** Whether the instance may run another turn, for every Project together. */
export async function getVoiceAllowance(
  db: Pick<typeof prisma, "voiceSettings" | "voiceUsage"> = prisma,
): Promise<VoiceAllowance> {
  const now = new Date();
  const [settings, turnsToday] = await Promise.all([
    db.voiceSettings.findUnique({
      where: { id: VOICE_SETTINGS_ID },
      select: { dailyTurnLimit: true, planUsage: true },
    }),
    db.voiceUsage.count({ where: { createdAt: { gte: startOfUtcDay(now) } } }),
  ]);

  return decideVoiceAllowance({
    dailyTurnLimit: settings
      ? settings.dailyTurnLimit
      : VOICE_SETTINGS_DEFAULTS.dailyTurnLimit,
    turnsToday,
    planUsage: readPlanUsage(settings?.planUsage),
    now,
  });
}

export type GetVoiceAllowanceOutput = Awaited<
  ReturnType<typeof getVoiceAllowance>
>;
