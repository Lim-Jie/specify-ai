import { expect, it } from "vitest";

import { ModelIdSchema, modelName } from "./models.js";

it.each([
  ["claude-opus-5-5", "Opus 5.5"],
  ["claude-fable-5", "Fable 5"],
  ["claude-haiku-4-5-20251001", "Haiku 4.5"],
  ["claude-sonnet-4-20250514", "Sonnet 4"],
  ["claude-mythos-preview", "claude-mythos-preview"],
])("names %s", (id, name) => {
  expect(modelName(id)).toBe(name);
});

it.each([
  "claude-opus-5-5",
  "gpt-6.1-terra",
  "openai/gpt-oss-120b",
  "accounts/fireworks/models/glm-5p3-flash",
  "qwen3:8b",
])("takes %s as the id of a model", (id) => {
  expect(ModelIdSchema.safeParse(id).success).toBe(true);
});

it.each(["", "/etc/passwd", "a b", '"><script>', "x".repeat(201)])(
  "refuses %j as the id of a model",
  (id) => {
    expect(ModelIdSchema.safeParse(id).success).toBe(false);
  },
);
