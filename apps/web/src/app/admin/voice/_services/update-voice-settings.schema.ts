import type { Effort } from "@workspace/voice-protocol";
import { z } from "zod";

export const UpdateVoiceSettingsSchema = z.object({
  model: z
    .string()
    .regex(/^claude-[a-z0-9-]+$/, "Pick a model.")
    .max(100),
  effort: z.enum([
    "low",
    "medium",
    "high",
    "xhigh",
    "max",
  ] as const satisfies readonly Effort[]),
  /** Null means no cap. */
  dailyTurnLimit: z
    .number("Enter a number, or leave it empty for no limit.")
    .int("Enter a whole number.")
    .min(1, "Enter 1 or more, or leave it empty for no limit.")
    .max(1_000_000, "Enter 1,000,000 or less.")
    .nullable(),
});

export type UpdateVoiceSettingsInput = z.infer<
  typeof UpdateVoiceSettingsSchema
>;
