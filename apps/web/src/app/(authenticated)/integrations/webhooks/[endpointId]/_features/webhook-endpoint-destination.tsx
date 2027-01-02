import type { GetWebhookEndpointOutput } from "@/app/_domains/webhooks/_services/get-webhook-endpoint";

type WebhookEndpointDestinationProps = {
  endpoint: GetWebhookEndpointOutput;
};

/** The destination, read only, in place of the edit form on Free. */
export function WebhookEndpointDestination({
  endpoint,
}: WebhookEndpointDestinationProps) {
  return (
    <dl className="grid items-start gap-x-10 gap-y-6 rounded-xl border bg-card p-5 text-base md:grid-cols-2 md:p-6">
      <div className="flex flex-col gap-1">
        <dt className="font-medium">Endpoint URL</dt>
        <dd className="font-mono text-sm break-all text-muted-foreground">
          {endpoint.url}
        </dd>
      </div>
      {endpoint.description && (
        <div className="flex flex-col gap-1">
          <dt className="font-medium">Description</dt>
          <dd className="text-muted-foreground">{endpoint.description}</dd>
        </div>
      )}
      <div className="flex flex-col gap-1">
        <dt className="font-medium">Events</dt>
        <dd className="flex flex-wrap gap-x-3 gap-y-1">
          {endpoint.eventTypes.map((type) => (
            <code
              key={type}
              className="font-mono text-sm text-muted-foreground"
            >
              {type}
            </code>
          ))}
        </dd>
      </div>
      <div className="flex flex-col gap-1">
        <dt className="font-medium">Projects</dt>
        <dd className="text-muted-foreground">
          {getCoverageLabel(endpoint.coverage)}
        </dd>
      </div>
    </dl>
  );
}

function getCoverageLabel(coverage: GetWebhookEndpointOutput["coverage"]) {
  if (coverage.kind === "all") {
    return "All projects, including projects created later.";
  }
  if (coverage.kind === "none") return "None. This endpoint receives nothing.";
  return coverage.projects.map((project) => project.name).join(", ");
}
