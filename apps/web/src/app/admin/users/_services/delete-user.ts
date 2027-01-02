import { deleteUserWithOrganizations } from "@/app/(authenticated)/account/settings/_services/delete-user-with-organizations";
import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

export async function deleteUser(
  { userId }: { userId: string },
  db: typeof prisma = prisma,
  removeUser: typeof deleteUserWithOrganizations = deleteUserWithOrganizations,
) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  // The denial needs the loaded User, so it belongs here rather than at the
  // transport edge.
  if (!user) {
    throw new NotFoundError("User not found");
  }

  const deletedUser = await removeUser({ userId }, db);

  return { success: true, user: deletedUser };
}
