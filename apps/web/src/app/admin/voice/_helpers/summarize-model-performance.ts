import { SWITCHABLE_MODELS, type TurnRole } from "@workspace/voice-protocol";

type Turn = {
  model: string;
  /** A `TurnRole`, stored as text. */
  role: string;
  firstTextMs: number | null;
  durationMs: number;
  apiEquivalentUsd: number;
};

/** Times are null while nothing was measured. */
export type ModelPerformance = {
  model: string;
  answers: number;
  firstTextMs: number | null;
  /** One answer in ten started later than this. */
  slowFirstTextMs: number | null;
  answerMs: number | null;
  liveEdits: number;
  liveEditMs: number | null;
  usdPerTurn: number | null;
};

const CONSULTANT: TurnRole = "consultant";

/** The smallest value that at least `share` of the values do not exceed. */
export function percentile(
  values: readonly number[],
  share: number,
): number | null {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * share) - 1)] ?? null;
}

/**
 * How fast each model was, the ones a User can switch between first. The median
 * and not the average: one slow answer would hide nine fast ones. The
 * Developer's turns count apart, since each is many times longer.
 */
export function summarizeModelPerformance(
  turns: readonly Turn[],
): ModelPerformance[] {
  const models = new Set<string>([
    ...SWITCHABLE_MODELS,
    ...turns.map(({ model }) => model),
  ]);
  return [...models].map((model) => {
    const own = turns.filter((turn) => turn.model === model);
    const answers = own.filter(({ role }) => role === CONSULTANT);
    const liveEdits = own.filter(({ role }) => role !== CONSULTANT);
    const firstTexts = answers.flatMap(({ firstTextMs }) =>
      firstTextMs === null ? [] : [firstTextMs],
    );
    const usd = own.reduce((sum, turn) => sum + turn.apiEquivalentUsd, 0);
    return {
      model,
      answers: answers.length,
      firstTextMs: percentile(firstTexts, 0.5),
      slowFirstTextMs: percentile(firstTexts, 0.9),
      answerMs: percentile(
        answers.map(({ durationMs }) => durationMs),
        0.5,
      ),
      liveEdits: liveEdits.length,
      liveEditMs: percentile(
        liveEdits.map(({ durationMs }) => durationMs),
        0.5,
      ),
      usdPerTurn: own.length > 0 ? usd / own.length : null,
    };
  });
}
