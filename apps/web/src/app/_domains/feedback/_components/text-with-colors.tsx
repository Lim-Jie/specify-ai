import { splitColorCodes } from "../_helpers/split-color-codes";
import { ColorSwatch } from "./color-swatch";

type TextWithColorsProps = {
  text: string;
};

/** A text with a swatch of the colour beside each colour code in it. */
export function TextWithColors({ text }: TextWithColorsProps) {
  return splitColorCodes(text).map((part, index) =>
    part.isColor ? (
      <span
        key={index}
        className="inline-flex items-center gap-1 rounded-full border bg-background px-1.5 align-middle font-mono text-[0.85em] leading-normal"
      >
        <ColorSwatch color={part.text} className="rounded-full" />
        {part.text}
      </span>
    ) : (
      part.text
    ),
  );
}
