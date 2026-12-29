import { VOICE_SETTINGS_ID } from "@/app/_domains/voice";
import { getVoiceAllowance } from "@/app/_domains/voice/_services/get-voice-allowance";
import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { RecordedUsage, RecordUsage } from "@workspace/voice-protocol";

/**
 * Counts one turn and answers whether the next one may run. A turn sent twice
 * counts once.
 */
export async function createVoiceUsage(
  { conversationId, plan, ...usage }: RecordUsage & { conversationId: string },
  db: typeof prisma = prisma,
): Promise<RecordedUsage> {
  const conversation = await db.voiceConversation.findUnique({
    where: { id: conversationId },
    select: { projectId: true, project: { select: { organizationId: true } } },
  });
  if (!conversation) throw new NotFoundError("Conversation not found.");
  const { projectId, project } = conversation;

  await db.$transaction(async (tx) => {
    const { count } = await tx.voiceUsage.createMany({
      data: [
        {
          ...usage,
          apiEquivalentUsd: usage.apiEquivalentUsd ?? 0,
          conversationId,
          projectId,
        },
      ],
      skipDuplicates: true,
    });
    // A late retry must not put an old report back over a newer one.
    if (count === 0 || !plan) return;
    const report = { planUsage: plan, planUsageAt: new Date() };
    await tx.voiceSettings.upsert({
      where: { id: VOICE_SETTINGS_ID },
      create: { id: VOICE_SETTINGS_ID, ...report },
      update: report,
    });
  });

  const { allowed, reason } = await getVoiceAllowance(
    { organizationId: project.organizationId },
    db,
  );
  return { allowance: { allowed, reason } };
}
