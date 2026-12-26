import { findInstallingMember } from "@/app/_domains/integration/_services/find-installing-member";
import { auth } from "@/server/auth";

/** Who is making a round trip to GitHub, and what they may do here. */
export async function findGitHubCaller(headers: Headers) {
  const session = await auth.api.getSession({ headers });
  if (!session) return { status: "signed-out" } as const;

  const organization = await auth.api.getFullOrganization({ headers });
  if (!organization) return { status: "no-organization" } as const;

  const owner = { userId: session.user.id, organizationId: organization.id };
  const member = await findInstallingMember(owner);

  return {
    status: "signed-in",
    owner,
    /** Null when they may not connect an Integration for the Organization. */
    memberId: member?.id ?? null,
  } as const;
}

export type FindGitHubCallerOutput = Awaited<
  ReturnType<typeof findGitHubCaller>
>;
