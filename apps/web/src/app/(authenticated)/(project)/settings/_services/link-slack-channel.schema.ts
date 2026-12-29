import { z } from "zod";

export const LinkSlackChannelSchema = z.object({
  projectId: z.string(),
  /** A channel's ID, or the link that Slack copies for it. */
  channel: z
    .string()
    .trim()
    .min(1, "Paste the link of a channel, or its ID.")
    .max(500, "This link is too long."),
});

export type LinkSlackChannelInput = z.infer<typeof LinkSlackChannelSchema>;
