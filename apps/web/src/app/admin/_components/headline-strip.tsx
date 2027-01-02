type HeadlineStripProps = {
  children: React.ReactNode;
};

/** Figures in one frame. A last row that is not full stretches to the sides. */
export function HeadlineStrip({ children }: HeadlineStripProps) {
  return (
    <div className="flex flex-wrap gap-px overflow-hidden rounded-xl border bg-border">
      {children}
    </div>
  );
}
