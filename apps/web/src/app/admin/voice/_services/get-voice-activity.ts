import { VOICE_SETTINGS_ID } from "@/app/_domains/voice";
import { prisma } from "@workspace/db";

/** An opaque value, different after each turn and each change of settings. */
export async function getVoiceActivity(db: typeof prisma = prisma) {
  const [turn, settings] = await Promise.all([
    db.voiceUsage.findFirst({
      orderBy: { createdAt: "desc" },
      select: { id: true },
    }),
    db.voiceSettings.findUnique({
      where: { id: VOICE_SETTINGS_ID },
      select: { updatedAt: true },
    }),
  ]);

  return `${turn?.id ?? ""}:${settings?.updatedAt.getTime() ?? 0}`;
}

export type GetVoiceActivityOutput = Awaited<
  ReturnType<typeof getVoiceActivity>
>;
