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
  it("lists every model a User can switch to, used or not", () => {
    expect(summarizeModelPerformance([])).toEqual(
      ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"].map(
        (model) => ({
          model,
          answers: 0,
          firstTextMs: null,
          slowFirstTextMs: null,
          answerMs: null,
          liveEdits: 0,
          liveEditMs: null,
          usdPerTurn: null,
        }),
      ),
    );
  });

  it("adds a model that was used before and can't be switched to", () => {
    const rows = summarizeModelPerformance([
      turn({ model: "claude-fable-5-2" }),
    ]);
    expect(rows.map(({ model }) => model)).toContain("claude-fable-5-2");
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

  it("measures each model by its own turns", () => {
    const turns = [
      turn({ firstTextMs: 1200 }),
      turn({ model: "claude-haiku-5-5", firstTextMs: 400 }),
    ];
    expect(find("claude-opus-5-5", turns)?.firstTextMs).toBe(1200);
    expect(find("claude-haiku-5-5", turns)?.firstTextMs).toBe(400);
  });
});
