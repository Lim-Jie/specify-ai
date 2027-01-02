type MessageTimeProps = {
  at: Date;
};

export function MessageTime({ at }: MessageTimeProps) {
  return (
    <time className="shrink-0 text-sm text-muted-foreground tabular-nums">
      {at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
    </time>
  );
}
