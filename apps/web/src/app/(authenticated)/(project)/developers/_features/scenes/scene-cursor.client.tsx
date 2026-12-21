"use client";

import { motion, useTransform } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import {
  getCursorPoint,
  getPressDepth,
  getProgress,
  type CursorStop,
  type Point,
} from "../../_helpers/scene-timeline";
import { useSceneClock } from "./scene-clock.context";

const RIPPLE = 480;

// Beside the middle, so the cursor leaves the words of what it presses readable.
const AIM = { x: 0.7, y: 0.6 };

/** Where to aim at an element, as if nothing around it were transformed. */
function getAimedPoint(element: HTMLElement, stage: Element) {
  const point = {
    x: element.offsetWidth * AIM.x,
    y: element.offsetHeight * AIM.y,
  };
  let node: Element | null = element;
  while (node instanceof HTMLElement && node !== stage) {
    point.x += node.offsetLeft;
    point.y += node.offsetTop;
    node = node.offsetParent;
    if (node && node !== stage) {
      point.x += node.clientLeft;
      point.y += node.clientTop;
    }
  }
  return point;
}

type SceneCursorProps = {
  path: readonly CursorStop[];
};

/** Goes to the elements around it that carry a `data-target`. */
export function SceneCursor({ path }: SceneCursorProps) {
  const clock = useSceneClock();
  const cursorRef = useRef<HTMLDivElement>(null);
  const [points, setPoints] = useState<Record<string, Point>>({});

  useLayoutEffect(() => {
    const stage = cursorRef.current?.parentElement;
    if (!stage) return;
    const targets = [...stage.querySelectorAll<HTMLElement>("[data-target]")];
    // Called at once, and again when a font or the page changes a size.
    const observer = new ResizeObserver(() => {
      setPoints(
        Object.fromEntries(
          targets.map((target) => [
            target.dataset.target ?? "",
            getAimedPoint(target, stage),
          ]),
        ),
      );
    });
    for (const element of [stage, ...targets]) observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const presses = path.filter((stop) => stop.isPress);
  const point = useTransform(clock, (time) =>
    getCursorPoint(path, points, time),
  );
  const x = useTransform(point, (value) => value?.x ?? 0);
  const y = useTransform(point, (value) => value?.y ?? 0);
  const opacity = useTransform(point, (value) => (value ? 1 : 0));
  const scale = useTransform(
    clock,
    (time) =>
      1 - 0.16 * Math.max(...presses.map(({ at }) => getPressDepth(time, at))),
  );
  const ripple = useTransform(clock, (time) => {
    const press = presses.filter(({ at }) => at <= time).at(-1);
    return press ? getProgress(time, press.at, RIPPLE) : 1;
  });
  const rippleScale = useTransform(ripple, [0, 1], [0.3, 1.25]);
  const rippleOpacity = useTransform(ripple, [0, 0.15, 1], [0, 1, 0]);

  return (
    <motion.div
      ref={cursorRef}
      className="absolute top-0 left-0 size-0"
      style={{ x, y, opacity }}
    >
      <motion.span
        className="absolute -top-4 -left-4 size-8 rounded-full border-2 border-foreground/30 bg-foreground/10"
        style={{ scale: rippleScale, opacity: rippleOpacity }}
      />
      {/* The tip is the corner of the drawing, so it is exactly on the point. */}
      <motion.svg
        viewBox="0 0 13 20"
        className="absolute top-0 left-0 h-5 w-[13px] overflow-visible fill-foreground stroke-background drop-shadow-sm"
        style={{ scale, originX: 0, originY: 0 }}
        strokeWidth={1.25}
        strokeLinejoin="round"
      >
        <path d="M0 0v16.2l3.9-3.7 2.5 6 2.7-1.1-2.5-5.9h5.5z" />
      </motion.svg>
    </motion.div>
  );
}
