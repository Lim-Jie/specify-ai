"use client";

import { useActiveOrganization } from "@/lib/auth";
import { Skeleton } from "@workspace/ui/components/skeleton";

export function ActiveOrganizationName() {
  const { data: activeOrg, isPending } = useActiveOrganization();

  if (isPending) return <Skeleton className="h-4 w-24" />;

  return <>{activeOrg?.name ?? "Organization"}</>;
}
