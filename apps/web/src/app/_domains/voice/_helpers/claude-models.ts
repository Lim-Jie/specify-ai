import { EFFORT_LEVELS, type Effort, MODELS } from "@workspace/voice-protocol";

/** The models an admin can pick. */
export const CLAUDE_MODELS: { id: string; label: string }[] = MODELS.map(
  ({ id, name }) => ({ id, label: `Claude ${name}` }),
);

/** The name of a model, or its id when it is not one an admin can pick. */
export function getModelLabel(model: string): string {
  return CLAUDE_MODELS.find(({ id }) => id === model)?.label ?? model;
}

export const EFFORT_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "Extra high",
  max: "Max",
} satisfies Record<Effort, string>;

export { EFFORT_LEVELS };
export type { Effort };
