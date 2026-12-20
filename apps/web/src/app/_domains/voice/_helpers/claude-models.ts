import { EFFORT_LEVELS, type Effort, MODELS } from "@workspace/voice-protocol";

/** The models an admin can pick. */
export const CLAUDE_MODELS: { id: string; label: string }[] = MODELS.map(
  ({ id, name }) => ({ id, label: `Claude ${name}` }),
);

export const EFFORT_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "Extra high",
  max: "Max",
} satisfies Record<Effort, string>;

export { EFFORT_LEVELS };
export type { Effort };
