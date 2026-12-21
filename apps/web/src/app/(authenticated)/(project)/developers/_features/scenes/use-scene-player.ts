import { useInView, useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useState, type RefObject } from "react";

// A browser draws nothing in a hidden tab, so the loop goes on where it was.
const LONGEST_FRAME = 100;

type ScenePlayerInput = {
  stageRef: RefObject<HTMLElement | null>;
  duration: number;
  /** A moment that shows the result, for people who prefer no motion. */
  finishedAt: number;
};

/** Runs the clock of a scene while it is on screen and not paused. */
export function useScenePlayer({
  stageRef,
  duration,
  finishedAt,
}: ScenePlayerInput) {
  const prefersStill = useReducedMotion() ?? false;
  const clock = useMotionValue(prefersStill ? finishedAt : 0);
  const isInView = useInView(stageRef, { amount: 0.75 });
  const [choice, setChoice] = useState<"play" | "pause" | null>(null);
  const isPlaying = choice === null ? !prefersStill : choice === "play";
  const isRunning = isPlaying && isInView;

  useEffect(() => {
    if (!isRunning) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const passed = Math.min(Math.max(now - last, 0), LONGEST_FRAME);
      last = now;
      clock.set((clock.get() + passed) % duration);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [clock, duration, isRunning]);

  return {
    clock,
    isPlaying,
    toggle: () => setChoice(isPlaying ? "pause" : "play"),
  };
}
