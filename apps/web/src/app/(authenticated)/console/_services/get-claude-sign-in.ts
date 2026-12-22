import { readPlanUsage, VOICE_SETTINGS_ID } from "@/app/_domains/voice";
import {
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import { execFile } from "node:child_process";
import { readClaudeAuthStatus } from "../_helpers/read-claude-auth-status";
import type { GetClaudeSignInInput } from "./get-claude-sign-in.schema";

const TIMEOUT_MS = 5_000;

/**
 * The Claude Code sign-in of the computer Specify runs on, which the voice
 * assistant falls back on outside production, and how much of its plan is
 * used. Specify asks Claude Code and never reads the sign-in itself.
 */
export async function getClaudeSignIn(
  { organizationId, userId }: GetClaudeSignInInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  if (process.env.NODE_ENV === "production") {
    throw new PreconditionFailedError(
      "A Claude Code sign-in is used only when Specify runs on your own computer.",
    );
  }

  const [output, apiKey, settings] = await Promise.all([
    runClaudeCode(["auth", "status", "--json"]),
    db.anthropicApiKey.findUnique({
      where: { organizationId },
      select: { organizationId: true },
    }),
    db.voiceSettings.findUnique({
      where: { id: VOICE_SETTINGS_ID },
      select: { planUsage: true, planUsageAt: true },
    }),
  ]);

  return {
    // Null when Claude Code is missing or gave no status.
    status: readClaudeAuthStatus(output),
    // The Organization's own API key comes first.
    isInUse: apiKey === null,
    planUsage: readPlanUsage(settings?.planUsage),
    planUsageAt: settings?.planUsageAt ?? null,
  };
}

// Signed out, Claude Code may still print its status, with a failing exit
// code; missing, it prints nothing.
function runClaudeCode(args: string[]): Promise<string> {
  return new Promise((resolve) => {
    execFile("claude", args, { timeout: TIMEOUT_MS }, (_error, stdout) => {
      resolve(stdout);
    });
  });
}

export type GetClaudeSignInOutput = Awaited<ReturnType<typeof getClaudeSignIn>>;
