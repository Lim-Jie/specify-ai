import { defaultRedirect } from "@/app/_constants/routes";
import { organization, useListOrganizations } from "@/lib/auth";
import { useRouter } from "next/navigation";

/**
 * Moves the User on from an Organization that is gone for them. The dashboard
 * would otherwise keep asking for its Projects.
 */
export function useOpenRemainingOrganization() {
  const router = useRouter();
  const { refetch } = useListOrganizations();

  return async () => {
    await refetch();
    const { data: organizations } = await organization.list();
    const remaining = organizations?.[0];
    if (remaining) {
      await organization.setActive({ organizationId: remaining.id });
    }
    router.push(defaultRedirect);
  };
}
