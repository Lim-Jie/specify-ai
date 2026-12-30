import {
  BadRequestError,
  NotFoundError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { UpdateAiModelInput } from "./ai-connection-ref.schema";
import { getConnectionModels } from "./get-connection-models";

/** Picks the model that a connection of the Organization answers with. */
export async function updateAiModel(
  {
    connection: { organizationId, ...connection },
    model,
    userId,
  }: UpdateAiModelInput & { userId: string },
  db: typeof prisma = prisma,
) {
  if (connection.provider === "anthropic") {
    throw new BadRequestError(
      "Claude's model is set for the whole instance, in Admin.",
    );
  }
  const { models } = await getConnectionModels(
    { organizationId, ...connection, userId },
    db,
  );
  // An address of one's own may have no list, and its owner knows it.
  const isOwnAddress = connection.provider === "custom";
  if (!models && !isOwnAddress) {
    throw new PreconditionFailedError(
      "The provider did not list its models. Try again in a moment.",
    );
  }
  if (!isOwnAddress && !models?.some(({ id }) => id === model)) {
    throw new BadRequestError("This model is not offered to this connection.");
  }

  const { count } = await db.aiConnection.updateMany({
    where: { organizationId, ...connection },
    data: { model },
  });
  if (count === 0) throw new NotFoundError("This is no longer connected.");
  return { organizationId, ...connection, model };
}
