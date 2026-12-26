import { VOICE_SETTINGS_ID } from "@/app/_domains/voice";
import { prisma } from "@workspace/db";
import {
  type ReportModels,
  ReportModelsSchema,
} from "@workspace/voice-protocol";

/**
 * Keeps what the voice agent's own sign-ins offer, for `getVoiceModels`. The
 * last list of a sign-in stands while Claude gives no new one.
 */
export async function updateAgentModels(
  report: ReportModels,
  db: typeof prisma = prisma,
) {
  await db.$transaction(async (tx) => {
    // One report at a time: two at once would both read the lists of before,
    // and the second would write them back over what the first brought.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('voice-agent-models'))`;
    const settings = await tx.voiceSettings.findUnique({
      where: { id: VOICE_SETTINGS_ID },
      select: { agentModels: true },
    });
    const known = ReportModelsSchema.safeParse(settings?.agentModels).data;
    const agentModels = {
      subscription: report.subscription ?? known?.subscription ?? null,
      server: report.server ?? known?.server ?? null,
    };
    await tx.voiceSettings.upsert({
      where: { id: VOICE_SETTINGS_ID },
      create: { id: VOICE_SETTINGS_ID, agentModels },
      update: { agentModels },
      select: { id: true },
    });
  });
}
