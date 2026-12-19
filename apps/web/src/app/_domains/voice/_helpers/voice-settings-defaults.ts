import {
  DEFAULT_EFFORT,
  DEFAULT_MODEL,
  type Effort,
  EffortSchema,
} from "@workspace/voice-protocol";

/** The one row of `voice_settings`. */
export const VOICE_SETTINGS_ID = "instance";

// Apply until an admin saves the settings, when no row exists yet.
export const VOICE_SETTINGS_DEFAULTS = {
  model: DEFAULT_MODEL,
  effort: DEFAULT_EFFORT,
  dailyTurnLimit: 300,
};

/** The stored effort, or the default for an unset or unknown one. */
export function readEffort(stored: string | null | undefined): Effort {
  const parsed = EffortSchema.safeParse(stored);
  return parsed.success ? parsed.data : VOICE_SETTINGS_DEFAULTS.effort;
}
