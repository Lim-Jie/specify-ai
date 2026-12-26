import { PrismaClient } from "./generated/prisma/client";
import { hidePageSecrets } from "./page-secrets";

type Adapter = NonNullable<
  ConstructorParameters<typeof PrismaClient>[0]["adapter"]
>;

export function createPrismaClient(adapter: Adapter) {
  // The extension changes no column's type, so callers keep the plain one.
  return new PrismaClient({ adapter }).$extends(
    hidePageSecrets,
  ) as unknown as PrismaClient;
}
