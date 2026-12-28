"use client";

import { motion, useTransform } from "motion/react";
import { FADE, getProgress, type Span } from "../../_helpers/scene-timeline";
import { useSceneClock } from "./scene-clock.context";
import { Caret, Shown, TypedText } from "./scene-parts.client";

type MockFieldProps = {
  label: string;
  /** Beside the label, such as "Optional". */
  hint?: string;
  placeholder: string;
  target?: string;
  /** What is typed into it. */
  text: string;
  typing: Span;
  /** While it has the focus. */
  focus: Span;
  /** When it is empty again. */
  clearedAt: number;
};

/** A drawing of a labelled text field that somebody fills in. */
export function MockField({
  label,
  hint,
  placeholder,
  target,
  text,
  typing,
  focus,
  clearedAt,
}: MockFieldProps) {
  const clock = useSceneClock();
  // A field left empty keeps its placeholder throughout.
  const placeholderOpacity = useTransform(clock, (time) =>
    !text || time <= typing.from
      ? 1
      : getProgress(time, clearedAt + FADE, FADE),
  );

  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1.5 font-medium">
        {label}
        {hint && (
          <span className="font-normal text-muted-foreground">{hint}</span>
        )}
      </span>
      <div
        data-target={target}
        className="relative flex h-7 items-center rounded-md border border-input px-2 dark:bg-input/30"
      >
        <Shown
          {...focus}
          className="absolute -inset-px rounded-md border border-ring ring-2 ring-ring/50"
        />
        <motion.span
          className="absolute text-muted-foreground"
          style={{ opacity: placeholderOpacity }}
        >
          {placeholder}
        </motion.span>
        <Shown
          from={-FADE}
          until={clearedAt}
          className="flex min-w-0 items-center overflow-hidden"
        >
          <TypedText text={text} typing={typing} />
          <Caret focus={focus} />
        </Shown>
      </div>
    </div>
  );
}
