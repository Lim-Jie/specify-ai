import { mapTexts } from "@workspace/widget-core";
import { Prisma } from "./generated/prisma/client";

type Args = Record<string, unknown>;
type Write = {
  args: Args;
  query: (args: Args) => Promise<unknown>;
};

/**
 * The text as Postgres can store it. It refuses the whole row for a NUL, or for
 * half an emoji in JSON, which is what a cut by length may leave.
 */
function toStorable(text: string) {
  return text.replace(/\0|\p{Surrogate}/gu, "");
}

function write({ args, query }: Write) {
  const safe = { ...args };
  // `create` and `update` are those of an upsert. A `where` stays as it is, as
  // it must not find what it did not ask for.
  for (const key of ["data", "create", "update"]) {
    if (key in args) safe[key] = mapTexts(args[key], toStorable, toStorable);
  }
  return query(safe);
}

/** Makes every text that a client writes storable, whoever sent it. */
export const keepTextStorable = Prisma.defineExtension({
  name: "keep-text-storable",
  query: {
    $allModels: {
      create: write,
      createMany: write,
      createManyAndReturn: write,
      update: write,
      updateMany: write,
      updateManyAndReturn: write,
      upsert: write,
    },
  },
});
