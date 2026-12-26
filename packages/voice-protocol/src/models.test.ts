import { expect, it } from "vitest";

import { modelName } from "./models.js";

it.each([
  ["claude-opus-5-5", "Opus 5.5"],
  ["claude-fable-5", "Fable 5"],
  ["claude-haiku-4-5-20251001", "Haiku 4.5"],
  ["claude-sonnet-4-20250514", "Sonnet 4"],
  ["claude-mythos-preview", "claude-mythos-preview"],
])("names %s", (id, name) => {
  expect(modelName(id)).toBe(name);
});
