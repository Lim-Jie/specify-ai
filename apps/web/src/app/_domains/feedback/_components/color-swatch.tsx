import { cn } from "@workspace/ui/lib/utils";

type ColorSwatchProps = {
  /** Checked with `isCssColor`: it can come from a visited page. */
  color: string;
  className?: string;
};

export function ColorSwatch({ color, className }: ColorSwatchProps) {
  return (
    <span
      className={cn("size-3 shrink-0 rounded-[3px] border", className)}
      style={{ backgroundColor: color }}
      aria-hidden
    />
  );
}
