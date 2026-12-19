import { VOICE_SETTINGS_ID } from "@/app/_domains/voice";
import { prisma } from "@workspace/db";
import { Prisma } from "@workspace/db/types";

/** Forgets the token. The assistant falls back to its own server's login. */
export async function deleteClaudeToken(db: typeof prisma = prisma) {
  await db.voiceSettings.updateMany({
    where: { id: VOICE_SETTINGS_ID },
    data: {
      claudeTokenCiphertext: null,
      claudeTokenLastFour: null,
      claudeTokenSetAt: null,
      planUsage: Prisma.DbNull,
      planUsageAt: null,
    },
  });
}
