import { z } from "zod";

import {
  AiSignInSchema,
  SPEECH_PROVIDERS,
  SpeechKeySchema,
} from "./ai-connection.js";
import { isClaudeModel, OfferedModelSchema } from "./models.js";
import { RequestTypeSchema } from "./request-type.js";

/**
 * Voice agent to web app, under `/api/internal/voice`, authenticated by
 * `Authorization: Bearer ${VOICE_SERVICE_SECRET}`. Never reachable with a
 * Reviewer token, and it sets no CORS header.
 */

export const EFFORT_LEVELS = ["low", "medium", "high", "xhigh", "max"] as const;
export const EffortSchema = z.enum(EFFORT_LEVELS);
export type Effort = z.infer<typeof EffortSchema>;

export const DEFAULT_EFFORT: Effort = "low";

/** GET /conversations/[id] */
export const ConversationBootstrapSchema = z.object({
  id: z.string(),
  project: z.object({
    id: z.string(),
    name: z.string(),
    /** The site's address, such as `https://staging.acme.com`. */
    siteUrl: z.string(),
  }),
  reviewerName: z.string(),
  /** The Claude session to resume, null for a first connection. */
  claudeSessionId: z.string().nullable(),
  model: z.string(),
  /** The ids of what the User can switch to. */
  offeredModels: z.array(z.string()),
  effort: EffortSchema,
  /**
   * The Anthropic API key of the Project's Organization. Null when it has none:
   * the agent then uses the Claude Code sign-in of its machine if
   * `claudeSubscription` allows it, and its own key otherwise.
   */
  anthropicApiKey: z.string().nullable(),
  /**
   * Whether the Organization runs on the Claude subscription of the agent's
   * machine while it has no key: only on a local instance, and only until an
   * owner or admin removes it.
   */
  claudeSubscription: z.boolean(),
  /**
   * What the Organization's assistant runs on. Null when it has nothing of its
   * own: the agent then uses its own key for the Claude API, if it has one.
   */
  ai: AiSignInSchema.nullable().optional(),
  /**
   * What its assistant listens with. Null when it has no key of its own: the
   * agent then listens the way its own settings say, and without any the User
   * can only type.
   */
  speech: SpeechKeySchema.nullable().optional(),
  /**
   * What was said so far, oldest first, for a provider that keeps no session.
   * Empty for a first connection.
   */
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string() }))
    .max(60)
    .optional(),
  /** Whether another turn may run, today's cap and the plan's limit included. */
  allowance: z.object({ allowed: z.boolean(), reason: z.string().nullable() }),
  recentComments: z.array(
    z.object({
      comment: z.string(),
      pageUrl: z.string().nullable(),
      status: z.string(),
      requestType: RequestTypeSchema.nullable(),
    }),
  ),
});
export type ConversationBootstrap = z.infer<typeof ConversationBootstrapSchema>;

/** PATCH /conversations/[id] answers 204. */
export const UpdateConversationSchema = z.object({
  claudeSessionId: z.string().optional(),
  ended: z.object({ reason: z.string() }).optional(),
});
export type UpdateConversation = z.infer<typeof UpdateConversationSchema>;

export const MESSAGE_ROLES = ["user", "assistant", "tool"] as const;

/** POST /conversations/[id]/messages answers 204. */
export const LogMessagesSchema = z.object({
  messages: z
    .array(
      z.object({
        /** Made by the agent, so a retried request stores nothing twice. */
        id: z.uuid(),
        role: z.enum(MESSAGE_ROLES),
        /** What was said, or one line saying what the tool did. */
        text: z.string(),
        toolName: z.string().optional(),
        pageUrl: z.string().optional(),
        /** True when the User spoke over the assistant before it finished. */
        interrupted: z.boolean().optional(),
        at: z.iso.datetime(),
      }),
    )
    .min(1)
    .max(50),
});
export type LogMessages = z.infer<typeof LogMessagesSchema>;

/** One window of the subscription's own limit, as Claude reports it. */
export const PlanWindowSchema = z.object({
  /** `five_hour`, `seven_day`, or a name added later. */
  name: z.string(),
  /** 0 to 1. */
  utilization: z.number(),
  resetsAt: z.iso.datetime().nullable(),
});

/** The Developer works for the Consultant, who talks with the User. */
export const TURN_ROLES = ["consultant", "developer"] as const;
export type TurnRole = (typeof TURN_ROLES)[number];

/** POST /conversations/[id]/usage, once per turn. */
export const RecordUsageSchema = z.object({
  /** Made by the agent, so a retried request counts nothing twice. */
  id: z.uuid(),
  role: z.enum(TURN_ROLES),
  model: z.string(),
  effort: EffortSchema,
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  cacheReadTokens: z.number().int().nonnegative(),
  cacheCreationTokens: z.number().int().nonnegative(),
  /**
   * What the turn would cost on an API key. Not money spent. Null when the
   * price of the model is not known.
   */
  apiEquivalentUsd: z.number().nonnegative().nullable(),
  firstTextMs: z.number().int().nonnegative().nullable(),
  durationMs: z.number().int().nonnegative(),
  plan: z
    .object({
      status: z.enum(["allowed", "allowed_warning", "rejected"]),
      windows: z.array(PlanWindowSchema),
    })
    .optional(),
});
export type RecordUsage = z.infer<typeof RecordUsageSchema>;

/** Its answer: whether the next turn may run. */
export const RecordedUsageSchema = z.object({
  allowance: z.object({ allowed: z.boolean(), reason: z.string().nullable() }),
});
export type RecordedUsage = z.infer<typeof RecordedUsageSchema>;

const ReportedModelsSchema = z.array(OfferedModelSchema).max(200).nullable();
const ReportedClaudeModelsSchema = z
  .array(OfferedModelSchema.refine(({ id }) => isClaudeModel(id)))
  .max(200)
  .nullable();

/**
 * PUT /models answers 204: what the sign-ins that only the agent holds offer.
 * Null when Claude did not say, so that the last list stands, and empty without
 * that sign-in.
 */
export const ReportModelsSchema = z.object({
  /** The Claude Code sign-in of the agent's machine. */
  subscription: ReportedClaudeModelsSchema,
  /** The agent's own key for the Claude API. */
  server: ReportedClaudeModelsSchema,
  /** The Grok sign-in of the agent's machine. */
  grok: ReportedModelsSchema.optional(),
  /** What the agent listens with on a key of its own, null without one. */
  speech: z
    .enum([...SPEECH_PROVIDERS, "local"])
    .nullable()
    .optional(),
  /** Whether the `grok` program of that machine failed the agent's own check. */
  grokRefused: z.boolean().optional(),
});
export type ReportModels = z.infer<typeof ReportModelsSchema>;
