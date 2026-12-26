import { z } from "zod";

/** Answers until an admin picks another one. */
export const DEFAULT_MODEL = "claude-opus-5-5";

export const ModelIdSchema = z
  .string()
  .regex(/^claude-[a-z0-9-]+$/, "Pick a model.")
  .max(100);

/** A Claude model that the assistant can run on. */
export const OfferedModelSchema = z.object({
  id: ModelIdSchema,
  /** Without "Claude" in front, such as `Opus 5.5`. */
  name: z.string().min(1).max(100),
});
export type OfferedModel = z.infer<typeof OfferedModelSchema>;

const CLAUDE_ID = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/;

/** The name of a model where no list gives one: `Opus 5.5`, or its id. */
export function modelName(id: string) {
  const [, line, major, minor] = CLAUDE_ID.exec(id) ?? [];
  if (!line || !major) return id;
  const version = minor ? `${major}.${minor}` : major;
  return `${line.charAt(0).toUpperCase()}${line.slice(1)} ${version}`;
}

/** How long the assistant took to its first words. */
export const AnswerTimeSchema = z.object({
  model: z.string(),
  firstTextMs: z.number(),
});
export type AnswerTime = z.infer<typeof AnswerTimeSchema>;
