import { prisma } from "@workspace/db";
import crypto from "crypto";

/**
 * Runs `work` for the first arrival of a webhook delivery, and answers null for
 * a repeat. The row is the only durable record that a delivery was seen, so a
 * unique constraint violation on its key is the replay signal.
 *
 * A delivery whose work failed is forgotten, so the next try is taken.
 */
export async function runOncePerDelivery<T>(
  key: string,
  work: () => Promise<T>,
): Promise<T | null> {
  try {
    await prisma.rateLimit.create({
      data: {
        id: crypto.randomUUID(),
        key,
        count: 1,
        lastRequest: BigInt(Date.now()),
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) return null;
    throw error;
  }

  try {
    return await work();
  } catch (error) {
    await prisma.rateLimit
      .deleteMany({ where: { key } })
      .catch((cause: unknown) => {
        console.error(`[webhook] could not forget the delivery ${key}:`, cause);
      });
    throw error;
  }
}

// Prisma's code for it. Any other failure says nothing about the delivery.
function isUniqueViolation(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "P2002";
}
