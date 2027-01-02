import { PrismaClient } from "./generated/prisma/client";
import { hidePageSecrets } from "./page-secrets";
import { keepTextStorable } from "./storable-text";

type Adapter = NonNullable<
  ConstructorParameters<typeof PrismaClient>[0]["adapter"]
>;

export function createPrismaClient(adapter: Adapter) {
  // The extensions change no column's type, so callers keep the plain one.
  return (
    new PrismaClient({ adapter })
      // First, so that a secret is looked for in the text as it is stored.
      .$extends(keepTextStorable)
      .$extends(hidePageSecrets) as unknown as PrismaClient
  );
}
