import { z } from "zod";

import { ModelSchema } from "./models.js";

/**
 * Widget to web app, under `/api/v1/voice`. Same headers as the Widget API:
 * `X-API-Key` (the Project public ID) and `X-Reviewer-Token`, with the origin
 * matched against the Project's Allowed origins.
 */

/** GET /api/v1/voice/config */
export const VoiceConfigSchema = z.object({
  /** The AI button is drawn only when true. */
  enabled: z.boolean(),
  reviewerName: z.string(),
});
export type VoiceConfig = z.infer<typeof VoiceConfigSchema>;

/** POST /api/v1/voice/sessions */
export const StartSessionSchema = z.object({
  /** Goes on with this conversation. Without it, a new one starts. */
  conversationId: z.uuid().optional(),
  pageUrl: z.url(),
  /** What the User chose. Without it, the one set on the dashboard. */
  model: ModelSchema.optional(),
});
export type StartSession = z.infer<typeof StartSessionSchema>;

export const StartedSessionSchema = z.object({
  conversationId: z.string(),
  /** The LiveKit address the browser connects to. */
  serverUrl: z.string(),
  token: z.string(),
  /** The Claude model that answers. */
  model: z.string(),
});
export type StartedSession = z.infer<typeof StartedSessionSchema>;

/** GET /api/v1/voice/sessions: what the Reviewer can go on with, latest first. */
export const PastConversationsSchema = z.object({
  conversations: z.array(
    z.object({
      id: z.string(),
      /** The first thing the Reviewer said in it. */
      title: z.string(),
      lastActivityAt: z.iso.datetime(),
    }),
  ),
});
export type PastConversations = z.infer<typeof PastConversationsSchema>;
export type PastConversation = PastConversations["conversations"][number];

/** GET /api/v1/voice/sessions/[id]: what was said in it, oldest first. */
export const PastMessagesSchema = z.object({
  messages: z.array(
    z.object({
      id: z.string(),
      role: z.enum(["user", "assistant"]),
      text: z.string(),
      at: z.iso.datetime(),
    }),
  ),
});
export type PastMessages = z.infer<typeof PastMessagesSchema>;

/** Body of a refusal when a conversation is opened. */
export const SessionRefusalSchema = z.object({
  error: z.string(),
  code: z
    .enum([
      "VOICE_DISABLED",
      "VOICE_NOT_CONFIGURED",
      "DAILY_LIMIT_REACHED",
      "MONTHLY_LIMIT_REACHED",
      "SUBSCRIPTION_LIMIT_REACHED",
    ])
    .optional(),
});

/** POST /api/v1/voice/sessions/[id]/end answers 204. */
