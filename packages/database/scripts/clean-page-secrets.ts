import "dotenv/config";
import { parseArgs } from "node:util";
import { createDatabaseAdapter } from "../adapter";
import { cleanPageSecrets, type PageRows } from "../clean-page-secrets";
import { PrismaClient } from "../generated/prisma/client";

// Hides the secrets of page addresses in the rows saved before Specify hid them
// itself. Run by hand, once every instance of the web app is up to date: it
// cannot be undone, so no migration does it.

const USAGE = `Usage: clean:page-secrets [--apply]

Finds rows that hold a secret of a page address, such as a reset or invite token.
Reports by default. --apply hides what it finds, which cannot be undone.`;

function readApply() {
  try {
    const options = { apply: { type: "boolean", default: false } } as const;
    return parseArgs({ options }).values.apply;
  } catch {
    return null;
  }
}

function describeError(error: unknown) {
  // Never the message: Prisma repeats the values of the query in it.
  if (!(error instanceof Error)) return "unknown error";
  return "code" in error ? `${error.name} ${String(error.code)}` : error.name;
}

async function main() {
  const apply = readApply();
  if (apply === null) {
    console.error(USAGE);
    return 1;
  }
  const url = process.env.DATABASE_URL ?? "";
  if (!URL.canParse(url)) {
    console.error("Set DATABASE_URL to the database to check.");
    return 1;
  }
  const { host, pathname } = new URL(url);
  console.log(`Database: ${pathname.slice(1)} on ${host}`);
  console.log(
    apply ? "Hiding what is found.\n" : "Report only, nothing is changed.\n",
  );

  // Not the client of `index.ts`, which hides what this looks for.
  const db = new PrismaClient({ adapter: createDatabaseAdapter() });
  try {
    // Prisma types each model apart, where this treats them alike.
    const rows = db as unknown as PageRows;
    const { found, hidden } = await cleanPageSecrets(rows, {
      apply,
      report: (line) => console.log(line),
    });
    if (!apply) {
      console.log(`\nRows with a secret: ${found}.`);
      if (found > 0) console.log("Run again with --apply to hide them.");
      return 0;
    }
    console.log(`\nRows with a secret: ${found}. Hidden: ${hidden}.`);
    if (hidden < found) console.log("Run again for the rows left alone.");
    return hidden < found ? 1 : 0;
  } catch (error) {
    console.error(
      `\nStopped: ${describeError(error)}. ` +
        (apply ? "What is hidden stays hidden. " : "") +
        "It is safe to run again.",
    );
    return 1;
  } finally {
    await db.$disconnect();
  }
}

void main().then((code) => {
  process.exitCode = code;
});
