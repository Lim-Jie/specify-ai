import { readPlanUsage, VOICE_SETTINGS_ID } from "@/app/_domains/voice";
import {
  anthropicKeyCipher,
  isAnthropicKeyStorageConfigured,
} from "@/app/_domains/voice/_services/anthropic-key-crypto";
import { ForbiddenError } from "@/server/errors/domain-errors";
import { isLocalInstance } from "@/utils/environment/is-local-instance";
import { prisma } from "@workspace/db";
import { execFile } from "node:child_process";
import { readClaudeAuthStatus } from "../_helpers/read-claude-auth-status";
import type { GetClaudeConnectionInput } from "./get-claude-connection.schema";

const CLAUDE_CODE_TIMEOUT_MS = 5_000;

/**
 * What the voice assistant of an Organization runs on: the Organization's own
 * API key or, on a local instance, the Claude Code sign-in of the computer
 * Specify runs on. Neither the key nor the sign-in leaves this function.
 */
export async function getClaudeConnection(
  { organizationId, userId }: GetClaudeConnectionInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId },
    select: { role: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const [key, organization] = await Promise.all([
    db.anthropicApiKey.findUnique({
      where: { organizationId },
      select: { ciphertext: true, lastFour: true, updatedAt: true },
    }),
    db.organization.findUnique({
      where: { id: organizationId },
      select: { claudeSubscriptionRemovedAt: true },
    }),
  ]);
  // A server never runs on a subscription, so it is not asked for one.
  const claudeSubscription = isLocalInstance()
    ? await readClaudeSubscription(
        { isRemoved: Boolean(organization?.claudeSubscriptionRemovedAt) },
        db,
      )
    : null;

  return {
    // The key always comes before the sign-in.
    apiKey: key
      ? {
          lastFour: key.lastFour,
          savedAt: key.updatedAt,
          isReadable: isReadable(key.ciphertext),
        }
      : null,
    claudeSubscription,
    canUpdate: ["owner", "admin"].includes(membership.role),
    canStore: isAnthropicKeyStorageConfigured(),
  };
}

export type GetClaudeConnectionOutput = Awaited<
  ReturnType<typeof getClaudeConnection>
>;

async function readClaudeSubscription(
  { isRemoved }: { isRemoved: boolean },
  db: typeof prisma,
) {
  if (isRemoved) return { isRemoved: true } as const;

  const [output, settings] = await Promise.all([
    runClaudeCode(["auth", "status", "--json"]),
    db.voiceSettings.findUnique({
      where: { id: VOICE_SETTINGS_ID },
      select: { planUsage: true, planUsageAt: true },
    }),
  ]);

  return {
    isRemoved: false as const,
    // Null when Claude Code is missing or gave no status.
    status: readClaudeAuthStatus(output),
    planUsage: readPlanUsage(settings?.planUsage),
    planUsageAt: settings?.planUsageAt ?? null,
  };
}

// Signed out, Claude Code may still print its status, with a failing exit
// code; missing, it prints nothing. `pnpm dev:all` names the Claude Code that
// the voice agent runs, which may be the only one on the computer.
function runClaudeCode(args: string[]): Promise<string> {
  return new Promise((resolve) => {
    execFile(
      process.env.VOICE_CLAUDE_CODE_PATH ?? "claude",
      args,
      { timeout: CLAUDE_CODE_TIMEOUT_MS },
      (_error, stdout) => {
        resolve(stdout);
      },
    );
  });
}

// False once the encryption key has changed: the API key must be pasted again.
function isReadable(ciphertext: string): boolean {
  try {
    anthropicKeyCipher.decrypt(ciphertext);
    return true;
  } catch {
    return false;
  }
}
