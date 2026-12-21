"use client";

import type { MotionValue } from "motion/react";
import { createContext, use } from "react";

/** Milliseconds into the loop. Everything in a scene is drawn from it. */
export const SceneClockContext = createContext<MotionValue<number> | null>(
  null,
);

export function useSceneClock() {
  const clock = use(SceneClockContext);
  if (!clock) throw new Error("A part of a scene is outside its SceneStage.");
  return clock;
}
