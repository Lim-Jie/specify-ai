// What the scripts that fill the development database share. Importing it
// refuses any database but one on this computer, before anything connects.

import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { generateApiKey } from "../src/app/_domains/project/_helpers/generate-api-key";
import { generatePublicId } from "../src/app/_domains/project/_helpers/generate-public-id";
import { generateReviewerToken } from "../src/app/_domains/project/_helpers/generate-reviewer-token";
import { readReviewerPin } from "../src/app/_domains/project/_helpers/reviewer-pin";
import type * as FindFreeTicketPrefix from "../src/app/_domains/project/_services/find-free-ticket-prefix";
import type * as CreateReviewerRecord from "../src/app/_domains/project/_services/create-reviewer-record";
import type * as GetUnusedReviewerPin from "../src/app/_domains/project/_services/get-unused-reviewer-pin";

const ENV_FILE = fileURLToPath(new URL("../.env.local", import.meta.url));

if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
refuseUnlessLocal(process.env.DATABASE_URL);

// Imported after the check, because the client reads the same variable.
const { prisma } = await import("@workspace/db");
// Required, because Node finds no named export in @workspace/db, a CommonJS
// package in TypeScript, when an ES module imports it by name.
const load = createRequire(import.meta.url);
const { createReviewerRecord } = load(
  "../src/app/_domains/project/_services/create-reviewer-record",
) as typeof CreateReviewerRecord;
const { findFreeTicketPrefix } = load(
  "../src/app/_domains/project/_services/find-free-ticket-prefix",
) as typeof FindFreeTicketPrefix;
const { getUnusedReviewerPin } = load(
  "../src/app/_domains/project/_services/get-unused-reviewer-pin",
) as typeof GetUnusedReviewerPin;

export { prisma };

function refuseUnlessLocal(databaseUrl: string | undefined) {
  const url = URL.canParse(databaseUrl ?? "") ? new URL(databaseUrl!) : null;
  const isLocal =
    url !== null &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
    // The driver lets this parameter replace the host above.
    !url.searchParams.has("host");

  if (!isLocal || process.env.NODE_ENV === "production") {
    console.error(
      "Refused: this only runs on a development database on localhost.",
    );
    process.exit(1);
  }
}

/**
 * The Organization's Project of this name, created if it has none, with the
 * widget and the voice assistant on.
 */
export async function seedProject(
  organizationId: string,
  name: string,
  siteUrl: string,
) {
  const existing = await prisma.project.findFirst({
    where: { organizationId, name },
    select: { id: true, publicId: true },
  });
  if (existing) {
    await prisma.widgetConfig.upsert({
      where: { projectId: existing.id },
      create: { projectId: existing.id, voiceEnabled: true },
      update: { enabled: true, voiceEnabled: true },
    });
    return existing;
  }

  const apiKey = generateApiKey();
  return prisma.project.create({
    data: {
      organizationId,
      name,
      siteUrl,
      publicId: generatePublicId(),
      ticketPrefix: await findFreeTicketPrefix({
        organizationId,
        projectName: name,
      }),
      apiKeyHash: apiKey.hash,
      apiKeyLastFour: apiKey.lastFour,
      widgetConfig: { create: { voiceEnabled: true } },
    },
    select: { id: true, publicId: true },
  });
}

/**
 * The PIN of the Project's Reviewer of this name. One who does not exist yet
 * is created, and one whose PIN no longer works gets a new one.
 */
export async function seedReviewer(projectId: string, name: string) {
  const existing = await prisma.reviewer.findFirst({
    where: { projectId, name },
    select: { id: true, pinEncrypted: true, isActive: true },
  });
  const current = readReviewerPin(existing?.pinEncrypted ?? null);
  if (existing?.isActive && current) return current;

  const pin = await getUnusedReviewerPin(projectId);
  const stored = { pinHash: pin.hash, pinEncrypted: pin.encrypted };
  if (existing) {
    await prisma.reviewer.update({
      where: { id: existing.id },
      data: { ...stored, isActive: true },
    });
  } else {
    await createReviewerRecord({
      projectId,
      name,
      token: generateReviewerToken().hash,
      ...stored,
    });
  }
  return pin.pin;
}
