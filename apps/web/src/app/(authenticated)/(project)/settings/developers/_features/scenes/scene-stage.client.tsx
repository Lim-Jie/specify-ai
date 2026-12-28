"use client";

import { Button } from "@workspace/ui/components/button";
import { Pause, Play } from "lucide-react";
import { useId, useRef } from "react";
import type { CursorStop } from "../../_helpers/scene-timeline";
import { SceneClockContext } from "./scene-clock.context";
import { SceneCursor } from "./scene-cursor.client";
import { useScenePlayer } from "./use-scene-player";

type SceneStageProps = {
  /** What happens in the scene, for people who cannot see it. */
  caption: string;
  duration: number;
  finishedAt: number;
  cursorPath: readonly CursorStop[];
  children: React.ReactNode;
};

/** Plays a short loop in which a cursor uses a drawing of a real screen. */
export function SceneStage({
  caption,
  duration,
  finishedAt,
  cursorPath,
  children,
}: SceneStageProps) {
  const captionId = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const { clock, isPlaying, toggle } = useScenePlayer({
    stageRef,
    duration,
    finishedAt,
  });

  return (
    <figure className="@container relative rounded-lg border bg-muted/60 p-3 pb-10 sm:p-5 sm:pb-10">
      <figcaption id={captionId} className="sr-only">
        {caption}
      </figcaption>
      <div
        ref={stageRef}
        aria-hidden
        className="pointer-events-none relative h-76 text-[11px] leading-4 text-foreground select-none"
      >
        <SceneClockContext value={clock}>
          {children}
          <SceneCursor path={cursorPath} />
        </SceneClockContext>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={isPlaying ? "Pause the animation" : "Play the animation"}
        aria-describedby={captionId}
        onClick={toggle}
        className="absolute right-1 bottom-1 text-muted-foreground sm:right-3"
      >
        {isPlaying ? <Pause /> : <Play />}
      </Button>
    </figure>
  );
}
