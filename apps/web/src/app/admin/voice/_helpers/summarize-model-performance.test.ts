import { describe, expect, it } from "vitest";
import {
  percentile,
  summarizeModelPerformance,
} from "./summarize-model-performance";

const turn = (
  overrides: Partial<Parameters<typeof summarizeModelPerformance>[0][number]>,
) => ({
  model: "claude-opus-5-5",
  role: "consultant",
  firstTextMs: 1000,
  durationMs: 2000,
  apiEquivalentUsd: 0.02,
  ...overrides,
});

const find = (model: string, turns: ReturnType<typeof turn>[]) =>
  summarizeModelPerformance(turns).find((row) => row.model === model);

describe("percentile", () => {
  it("is a value that was measured, whatever the order", () => {
    expect(percentile([30, 10, 20], 0.5)).toBe(20);
    expect(percentile([4, 3, 2, 1], 0.5)).toBe(2);
    expect(percentile([7], 0.9)).toBe(7);
  });

  it("is null without a value", () => {
    expect(percentile([], 0.5)).toBeNull();
  });
});

describe("summarizeModelPerformance", () => {
  it("lists every model that answered, whatever Claude offers now", () => {
    const rows = summarizeModelPerformance([
      turn({ model: "claude-retired-1" }),
      turn({ model: "claude-fable-5-2" }),
      turn({ model: "claude-retired-1" }),
    ]);
    expect(rows.map(({ model }) => model)).toEqual([
      "claude-fable-5-2",
      "claude-retired-1",
    ]);
  });

  it("keeps the Developer's long turns out of the answers", () => {
    const row = find("claude-opus-5-5", [
      turn({ firstTextMs: 900, durationMs: 2000 }),
      turn({ firstTextMs: 1100, durationMs: 4000 }),
      turn({ firstTextMs: 1000, durationMs: 3000 }),
      turn({ role: "developer", firstTextMs: 20_000, durationMs: 30_000 }),
    ]);
    expect(row).toMatchObject({
      answers: 3,
      firstTextMs: 1000,
      slowFirstTextMs: 1100,
      answerMs: 3000,
      liveEdits: 1,
      liveEditMs: 30_000,
      usdPerTurn: 0.02,
    });
  });

  it("leaves out a turn that ended before its first word", () => {
    const row = find("claude-opus-5-5", [
      turn({ firstTextMs: null }),
      turn({ firstTextMs: 1500 }),
    ]);
    expect(row).toMatchObject({ answers: 2, firstTextMs: 1500 });
  });

  it("takes a price only from the turns that have one", () => {
    const row = find("claude-opus-5-5", [
      turn({ apiEquivalentUsd: null }),
      turn({ apiEquivalentUsd: 0.04 }),
    ]);
    expect(row).toMatchObject({ answers: 2, usdPerTurn: 0.04 });
    const unpriced = find("gpt-6.1", [
      turn({ model: "gpt-6.1", apiEquivalentUsd: null }),
    ]);
    expect(unpriced?.usdPerTurn).toBeNull();
  });

  it("measures each model by its own turns", () => {
    const turns = [
      turn({ firstTextMs: 1200 }),
      turn({ model: "claude-haiku-5-5", firstTextMs: 400 }),
    ];
    expect(find("claude-opus-5-5", turns)?.firstTextMs).toBe(1200);
    expect(find("claude-haiku-5-5", turns)?.firstTextMs).toBe(400);
  });
});
