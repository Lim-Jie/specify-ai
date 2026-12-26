import { VOICE_SETTINGS_ID } from "@/app/_domains/voice";
import { prisma } from "@workspace/db";
import type { ReportModels } from "@workspace/voice-protocol";

/** Keeps what the voice agent's own sign-ins offer, for `getVoiceModels`. */
export async function updateAgentModels(
  agentModels: ReportModels,
  db: typeof prisma = prisma,
) {
  await db.voiceSettings.upsert({
    where: { id: VOICE_SETTINGS_ID },
    create: { id: VOICE_SETTINGS_ID, agentModels },
    update: { agentModels },
    select: { id: true },
  });
}
