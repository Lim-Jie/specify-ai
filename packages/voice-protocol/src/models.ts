import { z } from "zod";

/** The Claude models the assistant can run on. Each takes every effort level. */
export const MODELS = [
  { id: "claude-opus-5-5", name: "Opus 5.5" },
  { id: "claude-sonnet-5-5", name: "Sonnet 5.5" },
  { id: "claude-haiku-5-5", name: "Haiku 5.5" },
  { id: "claude-fable-5-2", name: "Fable 5.2" },
] as const;
export type ModelId = (typeof MODELS)[number]["id"];

export const DEFAULT_MODEL: ModelId = "claude-opus-5-5";

/** What the User can switch between while they talk. */
export const SWITCHABLE_MODELS: readonly ModelId[] = [
  "claude-opus-5-5",
  "claude-sonnet-5-5",
  "claude-haiku-5-5",
];

export const ModelSchema = z.enum(MODELS.map(({ id }) => id));

/** A model set by hand in the database may not be on the list. */
export function modelName(model: string) {
  return MODELS.find(({ id }) => id === model)?.name ?? model;
}

/** How long the assistant took to its first words. */
export const AnswerTimeSchema = z.object({
  model: z.string(),
  firstTextMs: z.number(),
});
export type AnswerTime = z.infer<typeof AnswerTimeSchema>;
