import { EFFORT_LEVELS, type OfferedModel } from "@workspace/voice-protocol";

/**
 * What the Claude API answers to `GET /v1/models`, with these models on it.
 *
 * Test-only module: nothing under `src/` imports it at runtime.
 */
export function modelsApiResponse(models: OfferedModel[]): Response {
  const supported = { supported: true };
  const effort = Object.fromEntries(
    EFFORT_LEVELS.map((level) => [level, supported]),
  );
  return Response.json({
    data: models.map(({ id, name }) => ({
      type: "model",
      id,
      display_name: `Claude ${name}`,
      lifecycle: "active",
      capabilities: { effort: { ...supported, ...effort } },
    })),
    has_more: false,
    first_id: models[0]?.id ?? null,
    last_id: models.at(-1)?.id ?? null,
  });
}
