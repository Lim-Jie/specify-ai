"use client";

import { cn } from "@workspace/ui/lib/utils";
import { motion, useTransform } from "motion/react";
import {
  getPressDepth,
  getTypedText,
  getVisibility,
  type Span,
} from "../../_helpers/scene-timeline";
import { useSceneClock } from "./scene-clock.context";

type ShownProps = Span & {
  className?: string;
  children?: React.ReactNode;
};

/** On screen for a part of the loop. */
export function Shown({ from, until, className, children }: ShownProps) {
  const clock = useSceneClock();
  const opacity = useTransform(clock, (time) =>
    getVisibility(time, { from, until }),
  );
  return (
    <motion.div className={className} style={{ opacity }}>
      {children}
    </motion.div>
  );
}

/** The same, for a menu, a dialog or a toast: it also comes up a little. */
export function Popped({ from, until, className, children }: ShownProps) {
  const clock = useSceneClock();
  const opacity = useTransform(clock, (time) =>
    getVisibility(time, { from, until }),
  );
  const y = useTransform(opacity, [0, 1], [6, 0]);
  const scale = useTransform(opacity, [0, 1], [0.97, 1]);
  return (
    <motion.div className={className} style={{ opacity, y, scale }}>
      {children}
    </motion.div>
  );
}

type PressedProps = {
  /** When the cursor presses it. */
  at: number;
  target: string;
  className?: string;
  children: React.ReactNode;
};

/** What the cursor presses. It gives in with the cursor. */
export function Pressed({ at, target, className, children }: PressedProps) {
  const clock = useSceneClock();
  const scale = useTransform(
    clock,
    (time) => 1 - 0.04 * getPressDepth(time, at),
  );
  return (
    <motion.div data-target={target} className={className} style={{ scale }}>
      {children}
    </motion.div>
  );
}

type TypedTextProps = {
  text: string;
  typing: Span;
  className?: string;
};

export function TypedText({ text, typing, className }: TypedTextProps) {
  const clock = useSceneClock();
  const typed = useTransform(clock, (time) => getTypedText(text, time, typing));
  return (
    <motion.span className={cn("whitespace-pre", className)}>
      {typed}
    </motion.span>
  );
}

type CaretProps = {
  /** While the field has the focus. */
  focus: Span;
};

export function Caret({ focus }: CaretProps) {
  const clock = useSceneClock();
  const opacity = useTransform(clock, (time) =>
    time >= focus.from && time < focus.until ? 1 : 0,
  );
  return (
    <motion.span
      className="h-3.5 w-px shrink-0 bg-foreground"
      style={{ opacity }}
    />
  );
}
