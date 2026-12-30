import { prisma } from "@workspace/db";
import {
  type AgentReport,
  readAgentReport,
} from "../_helpers/read-agent-report";
import { VOICE_SETTINGS_ID } from "../_helpers/voice-settings-defaults";

/** What the voice agent said last of its own sign-ins, or null before it did. */
export async function getAgentReport(
  db: Pick<typeof prisma, "voiceSettings"> = prisma,
): Promise<AgentReport | null> {
  const settings = await db.voiceSettings.findUnique({
    where: { id: VOICE_SETTINGS_ID },
    select: { agentModels: true },
  });
  return readAgentReport(settings?.agentModels);
}

export type GetAgentReportOutput = Awaited<ReturnType<typeof getAgentReport>>;
