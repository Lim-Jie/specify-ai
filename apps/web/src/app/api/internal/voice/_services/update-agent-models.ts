import { VOICE_SETTINGS_ID } from "@/app/_domains/voice";
import { prisma } from "@workspace/db";
import {
  type ReportModels,
  ReportModelsSchema,
} from "@workspace/voice-protocol";

/**
 * Keeps what the voice agent says of its own sign-ins, for `getAgentReport`. The
 * last list of a sign-in stands while its provider gives no new one, and so does
 * all that an older agent does not mention.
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
    const agentModels: ReportModels = {
      subscription: report.subscription ?? known?.subscription ?? null,
      server: report.server ?? known?.server ?? null,
      grok: report.grok ?? known?.grok ?? null,
      // Null is an answer here: the agent has nothing to listen with.
      speech: report.speech === undefined ? known?.speech : report.speech,
      grokRefused: report.grokRefused ?? known?.grokRefused,
    };
    await tx.voiceSettings.upsert({
      where: { id: VOICE_SETTINGS_ID },
      create: { id: VOICE_SETTINGS_ID, agentModels },
      update: { agentModels },
      select: { id: true },
    });
  });
}
