import { describe, expect, it } from "vitest";

import { offerModels } from "./offer-models.js";

const yes = { supported: true };
const no = { supported: false };
const effort = {
  supported: true,
  low: yes,
  medium: yes,
  high: yes,
  xhigh: yes,
  max: yes,
};
const model = (change: Partial<Parameters<typeof offerModels>[0][number]>) => ({
  id: "claude-opus-5-6",
  display_name: "Claude Opus 5.6",
  lifecycle: "active",
  capabilities: { effort },
  ...change,
});

describe("offerModels", () => {
  it("names a model as the Claude API does", () => {
    expect(offerModels([model({})])).toEqual([
      { id: "claude-opus-5-6", name: "Opus 5.6" },
    ]);
  });

  it.each([
    ["is deprecated", { lifecycle: "deprecated" }],
    ["takes no effort", { capabilities: { effort: { ...effort, ...no } } }],
    [
      "lacks one effort level",
      { capabilities: { effort: { ...effort, xhigh: null } } },
    ],
    [
      "refuses one effort level",
      { capabilities: { effort: { ...effort, max: no } } },
    ],
    ["says nothing of its effort", { capabilities: null }],
    ["is not a Claude model", { id: "other-model" }],
  ])("leaves out one that %s", (_case, change) => {
    expect(offerModels([model(change)])).toEqual([]);
  });
});
