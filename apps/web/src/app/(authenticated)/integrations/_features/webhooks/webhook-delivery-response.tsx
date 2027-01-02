import { cn } from "@workspace/ui/lib/utils";

type WebhookDeliveryResponseProps = {
  responseStatus: number | null;
  durationMs: number | null;
};

/** An Attempt's response code, or "No response", and its duration. */
export function WebhookDeliveryResponse({
  responseStatus,
  durationMs,
}: WebhookDeliveryResponseProps) {
  const isSuccess =
    responseStatus !== null && responseStatus >= 200 && responseStatus < 300;
  return (
    <span className="inline-flex items-center gap-2 text-sm whitespace-nowrap text-muted-foreground">
      <code
        className={cn(
          "font-mono",
          isSuccess ? "text-success" : "text-destructive",
        )}
      >
        {responseStatus ?? "No response"}
      </code>
      {durationMs !== null && formatDuration(durationMs)}
    </span>
  );
}

function formatDuration(durationMs: number) {
  return durationMs < 1000
    ? `${durationMs} ms`
    : `${(durationMs / 1000).toFixed(1)} s`;
}
