import { z } from "zod";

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
  /** Rejoins this conversation, after a page load for instance. */
  conversationId: z.uuid().optional(),
  /** Starts a new conversation even when a recent one could continue. */
  fresh: z.boolean().optional(),
  pageUrl: z.url(),
});
export type StartSession = z.infer<typeof StartSessionSchema>;

export const StartedSessionSchema = z.object({
  conversationId: z.string(),
  /** False when a recent conversation is picked up where it stopped. */
  isNew: z.boolean(),
  /** The LiveKit address the browser connects to. */
  serverUrl: z.string(),
  token: z.string(),
});
export type StartedSession = z.infer<typeof StartedSessionSchema>;

/** Body of a refusal on either route. */
export const SessionRefusalSchema = z.object({
  error: z.string(),
  code: z
    .enum([
      "VOICE_DISABLED",
      "VOICE_NOT_CONFIGURED",
      "DAILY_LIMIT_REACHED",
      "SUBSCRIPTION_LIMIT_REACHED",
    ])
    .optional(),
});

/** POST /api/v1/voice/sessions/[id]/end answers 204. */
