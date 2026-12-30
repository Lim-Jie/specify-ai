import z from "zod";
import type { ProgramSignIn } from "../_types/program-sign-in";

const AuthStatusSchema = z.object({
  loggedIn: z.boolean(),
  subscriptionType: z.string().nullish(),
});

/**
 * What `claude auth status --json` printed, or null when it is no status. Never
 * its email or organization.
 */
export function readClaudeAuthStatus(output: string): ProgramSignIn | null {
  let json: unknown;
  try {
    json = JSON.parse(output);
  } catch {
    return null;
  }
  const parsed = AuthStatusSchema.safeParse(json);
  if (!parsed.success) return null;

  const { loggedIn, subscriptionType } = parsed.data;
  return {
    isSignedIn: loggedIn,
    plan:
      loggedIn && subscriptionType
        ? subscriptionType.charAt(0).toUpperCase() + subscriptionType.slice(1)
        : null,
  };
}
