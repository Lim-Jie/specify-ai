import { auth } from "@/server/auth";
import { BadRequestError } from "@/server/errors/domain-errors";
import { deleteUserWithOrganizations } from "./delete-user-with-organizations";

type DeleteAccountServiceInput = {
  userId: string;
  password: string;
  headers: Headers;
};

export async function deleteAccount(
  { userId, password, headers }: DeleteAccountServiceInput,
  removeUser: typeof deleteUserWithOrganizations = deleteUserWithOrganizations,
) {
  await auth.api
    .verifyPassword({ body: { password }, headers })
    .catch(rethrowRefusal);

  await removeUser({ userId });

  // The session went with the User. This clears its cookie.
  await auth.api.signOut({ headers });

  return { success: true };
}

function rethrowRefusal(error: unknown): never {
  if (error instanceof Error) {
    // Better Auth reports a rejected password through the message, not a
    // code, and it keeps winning over the OAuth branch below: a message
    // naming both tells the User which of the two to act on.
    if (
      error.message.includes("Invalid") ||
      error.message.includes("incorrect") ||
      error.message.includes("password")
    ) {
      throw new BadRequestError("Password is incorrect.");
    }

    if (error.message.includes("OAuth") || error.message.includes("provider")) {
      throw new BadRequestError(
        "Please contact support to delete your account.",
      );
    }
  }

  throw error;
}
