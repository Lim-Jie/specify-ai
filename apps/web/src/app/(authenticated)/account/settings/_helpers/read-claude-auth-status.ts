import z from "zod";

const AuthStatusSchema = z.object({
  loggedIn: z.boolean(),
  subscriptionType: z.string().nullish(),
});

/** All the dashboard shows of a sign-in: never its email or organization. */
export type ClaudeAuthStatus = {
  isSignedIn: boolean;
  /** As in "Max", or null when Claude Code names none. */
  plan: string | null;
};

/** What `claude auth status --json` printed, or null when it is no status. */
export function readClaudeAuthStatus(output: string): ClaudeAuthStatus | null {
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
