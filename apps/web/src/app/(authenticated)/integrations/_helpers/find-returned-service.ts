const SERVICES = ["github", "linear", "jira", "trello", "slack"] as const;

export type ServiceName = (typeof SERVICES)[number];

type PageParams = Record<string, string | string[] | undefined>;

/**
 * The service whose own page a person comes back from. Its routes say how that
 * went with `?<service>=...`, or with `?error=<service>_...`.
 */
export function findReturnedService(params: PageParams): ServiceName | null {
  const { error } = params;
  const returned = SERVICES.find(
    (service) =>
      params[service] !== undefined ||
      (typeof error === "string" && error.startsWith(`${service}_`)),
  );
  return returned ?? null;
}
