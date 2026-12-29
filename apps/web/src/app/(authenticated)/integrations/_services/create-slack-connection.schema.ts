import { z } from "zod";

// Sent in a header, so nothing else may get through.
const BOT_TOKEN = /^xoxb-[A-Za-z0-9-]{1,250}$/;

/** Says what was pasted instead of the token that Specify needs. */
function describeTokenProblem(token: string): string | null {
  if (BOT_TOKEN.test(token)) return null;
  if (token.startsWith("xoxb-")) {
    return "This token is not complete, or has a sign that does not belong in it. Copy it again from Slack.";
  }
  if (token.startsWith("xoxp-")) {
    return "This is a user token. Copy the Bot User OAuth Token instead, which starts with xoxb-.";
  }
  if (token.startsWith("xapp-")) {
    return "This is an app-level token. Copy the Bot User OAuth Token instead, which starts with xoxb-.";
  }
  if (token.startsWith("xoxe")) {
    return "This token expires every 12 hours, because token rotation is on for the app. Create a new app with the link in step 1, then copy its token.";
  }
  return "Paste the Bot User OAuth Token. It starts with xoxb-.";
}

export const CreateSlackConnectionSchema = z.object({
  botToken: z
    .string()
    .trim()
    .superRefine((token, ctx) => {
      const message = describeTokenProblem(token);
      if (message) ctx.addIssue({ code: "custom", message });
    }),
});

export type CreateSlackConnectionInput = z.infer<
  typeof CreateSlackConnectionSchema
>;
