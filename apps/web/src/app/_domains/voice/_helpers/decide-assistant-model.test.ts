import { describe, expect, it } from "vitest";
import {
  decideAssistantModel,
  getFirstModel,
  offerToReviewers,
} from "./decide-assistant-model";

const claudeModel = "claude-opus-5-5";
const model = (id: string) => ({ id, name: id.toUpperCase() });

describe("decideAssistantModel", () => {
  it("takes Claude's from Admin, whatever Claude runs on", () => {
    expect(decideAssistantModel({ connection: null, claudeModel })).toBe(
      claudeModel,
    );
    const connection = {
      kind: "api_key",
      provider: "anthropic",
      stored: { model: "another" },
    } as const;
    expect(decideAssistantModel({ connection, claudeModel })).toBe(claudeModel);
  });

  it("takes every other one from its own connection", () => {
    const connection = {
      kind: "api_key",
      provider: "mistral",
      stored: { model: "mistral-large-3" },
    } as const;
    expect(decideAssistantModel({ connection, claudeModel })).toBe(
      "mistral-large-3",
    );
    const without = { ...connection, stored: { model: null } };
    expect(
      decideAssistantModel({ connection: without, claudeModel }),
    ).toBeNull();
  });
});

describe("getFirstModel", () => {
  it("is the first of the list, or our own idea without one", () => {
    const mistral = { kind: "api_key", provider: "mistral" } as const;
    expect(getFirstModel(mistral, [model("a"), model("b")])).toBe("a");
    expect(getFirstModel(mistral, null)).toMatch(/^mistral/);
  });
});

describe("offerToReviewers", () => {
  it("offers the list, with the default in it", () => {
    const models = [model("a"), model("b")];
    expect(offerToReviewers(models, model("b"))).toEqual(models);
    expect(offerToReviewers(models, model("c"))).toEqual([
      model("c"),
      ...models,
    ]);
  });

  it("offers only the default out of a catalogue, or without a list", () => {
    const catalogue = Array.from({ length: 41 }, (_, i) => model(`m${i}`));
    expect(offerToReviewers(catalogue, { id: "m3", name: "m3" })).toEqual([
      model("m3"),
    ]);
    expect(offerToReviewers(null, model("a"))).toEqual([model("a")]);
  });
});
