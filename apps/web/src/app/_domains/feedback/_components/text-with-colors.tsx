import { cn } from "@workspace/ui/lib/utils";

import { splitColorCodes } from "../_helpers/split-color-codes";
import { ColorSwatch } from "./color-swatch";

type TextWithColorsProps = {
  text: string;
  colorClassName?: string;
};

/** A text with a swatch of the colour beside each colour code in it. */
export function TextWithColors({ text, colorClassName }: TextWithColorsProps) {
  return splitColorCodes(text).map((part, index) =>
    part.isColor ? (
      <span
        key={index}
        className={cn(
          "inline-flex items-center gap-1 rounded-full border bg-background px-1.5 align-middle font-mono text-[0.85em] leading-normal",
          colorClassName,
        )}
      >
        <ColorSwatch color={part.text} className="rounded-full" />
        {part.text}
      </span>
    ) : (
      part.text
    ),
  );
}
