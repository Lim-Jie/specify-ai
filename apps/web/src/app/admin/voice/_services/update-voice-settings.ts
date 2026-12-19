import { VOICE_SETTINGS_ID } from "@/app/_domains/voice";
import { prisma } from "@workspace/db";
import type { UpdateVoiceSettingsInput } from "./update-voice-settings.schema";

export async function updateVoiceSettings(
  { model, effort, dailyTurnLimit }: UpdateVoiceSettingsInput,
  db: typeof prisma = prisma,
) {
  const data = { model, effort, dailyTurnLimit };

  await db.voiceSettings.upsert({
    where: { id: VOICE_SETTINGS_ID },
    create: { id: VOICE_SETTINGS_ID, ...data },
    update: data,
    select: { id: true },
  });
}
