import { EFFORT_LEVELS } from "./internal-api.js";
import type { Effort } from "./internal-api.js";
import { isClaudeModel, OfferedModelSchema } from "./models.js";
import type { OfferedModel } from "./models.js";

type Support = { supported: boolean };

/** What is read of a model that the Claude API lists. */
type ListedModel = {
  id: string;
  display_name: string;
  lifecycle: string;
  capabilities: { effort: Support & Record<Effort, Support | null> } | null;
};

/**
 * The models the assistant can run on, of all that the Claude API lists. It
 * runs at the effort set on the dashboard, so a model has to take every one.
 * A deprecated model stays out: it would be gone in the middle of its use.
 */
export function offerModels(listed: readonly ListedModel[]): OfferedModel[] {
  return listed.flatMap(({ id, display_name, lifecycle, capabilities }) => {
    const effort = capabilities?.effort;
    if (!isClaudeModel(id)) return [];
    if (lifecycle !== "active" || !effort?.supported) return [];
    if (!EFFORT_LEVELS.every((level) => effort[level]?.supported)) return [];
    const { data } = OfferedModelSchema.safeParse({
      id,
      name: display_name.replace(/^Claude /, ""),
    });
    return data ? [data] : [];
  });
}
