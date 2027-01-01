type CardMetricProps = {
  label: string;
  value: React.ReactNode;
};

/** A figure on a card. Spans only: the whole card can be a link or a button. */
export function CardMetric({ label, value }: CardMetricProps) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-xs text-muted-foreground">
        {label}
      </span>
      <span className="block truncate text-base font-medium tabular-nums">
        {value}
      </span>
    </span>
  );
}
