import { prisma } from "@workspace/db";
import {
  type ReportModels,
  ReportModelsSchema,
} from "@workspace/voice-protocol";
import { VOICE_SETTINGS_ID } from "../_helpers/voice-settings-defaults";

/** What the voice agent said last of its own sign-ins, or null before it did. */
export async function getAgentReport(
  db: Pick<typeof prisma, "voiceSettings"> = prisma,
): Promise<ReportModels | null> {
  const settings = await db.voiceSettings.findUnique({
    where: { id: VOICE_SETTINGS_ID },
    select: { agentModels: true },
  });
  return ReportModelsSchema.safeParse(settings?.agentModels).data ?? null;
}

export type GetAgentReportOutput = Awaited<ReturnType<typeof getAgentReport>>;
