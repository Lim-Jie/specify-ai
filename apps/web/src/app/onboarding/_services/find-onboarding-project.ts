import { prisma } from "@workspace/db";

/** The Project a User created in a set-up they did not finish, if any. */
export async function findOnboardingProject(
  { userId }: { userId: string },
  db: typeof prisma = prisma,
) {
  return db.project.findFirst({
    where: {
      organization: { members: { some: { userId, role: "owner" } } },
    },
    select: { id: true, name: true, publicId: true },
    orderBy: { createdAt: "asc" },
  });
}

export type FindOnboardingProjectOutput = Awaited<
  ReturnType<typeof findOnboardingProject>
>;
