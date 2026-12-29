import { z } from "zod";

import { CallUsageSchema, TurnUsageSchema } from "./grok-usage.js";

const ModelStateSchema = z.object({
  currentModelId: z.string().optional(),
  availableModels: z.array(
    z.object({
      modelId: z.string(),
      name: z.string().optional(),
      _meta: z
        .object({
          reasoningEfforts: z
            .array(z.object({ value: z.string() }))
            .catch([])
            .default([]),
        })
        .optional(),
    }),
  ),
});
export type ModelState = z.infer<typeof ModelStateSchema>;

export const InitializedSchema = z.object({
  authMethods: z.array(z.object({ id: z.string() })),
  _meta: z.object({ modelState: ModelStateSchema.optional() }).optional(),
});

export const SessionSchema = z.object({
  sessionId: z.string(),
  models: ModelStateSchema,
});

export const AnsweredSchema = z.object({
  stopReason: z.string(),
  _meta: z.object({ usage: TurnUsageSchema.optional() }).optional(),
});

const ToolNameSchema = z.object({
  "x.ai/tool": z.object({ name: z.string() }),
});

/** What it tells while it works, as far as it matters here. */
export const UpdateSchema = z.object({
  update: z.discriminatedUnion("sessionUpdate", [
    z.object({
      sessionUpdate: z.literal("agent_message_chunk"),
      content: z.object({ type: z.literal("text"), text: z.string() }),
    }),
    z.object({
      sessionUpdate: z.literal("tool_call"),
      toolCallId: z.string(),
      _meta: ToolNameSchema.optional().catch(undefined),
    }),
    z.object({
      sessionUpdate: z.literal("tool_call_update"),
      toolCallId: z.string(),
      status: z.string().optional(),
    }),
    z.object({
      sessionUpdate: z.literal("available_commands_update"),
      _meta: z
        .object({ tools: z.array(z.string()) })
        .optional()
        .catch(undefined),
    }),
    z.object({
      sessionUpdate: z.literal("response_completed"),
      usage: CallUsageSchema,
    }),
  ]),
});

export const PermissionSchema = z.object({
  options: z.array(z.object({ optionId: z.string(), kind: z.string() })),
});
