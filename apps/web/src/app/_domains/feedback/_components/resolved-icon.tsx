type ResolvedIconProps = Omit<React.ComponentProps<"svg">, "children">;

/** A ticked box, on the same grid as the Lucide icons it stands beside. */
export function ResolvedIcon({ className, ...props }: ResolvedIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <rect x="2" y="2" width="20" height="20" rx="3" fill="currentColor" />
      <path
        d="m7 12.5 3.5 3.5L17 8.5"
        className="stroke-success-foreground"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
