import {
  EFFORT_LEVELS,
  type Effort,
  modelName,
} from "@workspace/voice-protocol";

/** The full name of a model, or its id when that does not tell the name. */
export function getModelLabel(model: string): string {
  const name = modelName(model);
  return name === model ? model : `Claude ${name}`;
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
