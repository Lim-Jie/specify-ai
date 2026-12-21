// Fills the local development database with what a demo needs, and writes the
// logins to .specify-demo.json. Safe to run again: it keeps what is there.
//
//   pnpm --filter web seed:demo

import { hashPassword, verifyPassword } from "better-auth/crypto";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { generateApiKey } from "../src/app/_domains/project/_helpers/generate-api-key";
import { generatePublicId } from "../src/app/_domains/project/_helpers/generate-public-id";
import { generateReviewerToken } from "../src/app/_domains/project/_helpers/generate-reviewer-token";
import { readReviewerPin } from "../src/app/_domains/project/_helpers/reviewer-pin";
import type * as CreateReviewerRecord from "../src/app/_domains/project/_services/create-reviewer-record";
import type * as GetUnusedReviewerPin from "../src/app/_domains/project/_services/get-unused-reviewer-pin";

const DASHBOARD_ORIGIN = "http://localhost:3100";
const SITE_ORIGIN = "http://localhost:3101";
const EMAIL = "owner@specify.test";
const ORGANIZATION = { name: "Specify demo", slug: "specify-demo" };
const PROJECT_NAME = "Tanah Ceramics";
const REVIEWER_NAME = "Demo reviewer";

const pathTo = (relative: string) =>
  fileURLToPath(new URL(relative, import.meta.url));
const ENV_FILE = pathTo("../.env.local");
const DEMO_FILE = pathTo("../../../.specify-demo.json");
const SITE_ENV_FILE = pathTo("../../../examples/staging-site/.env.local");

const DemoFileSchema = z.object({
  password: z.string(),
});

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
const { getUnusedReviewerPin } = load(
  "../src/app/_domains/project/_services/get-unused-reviewer-pin",
) as typeof GetUnusedReviewerPin;

const previous = await readDemoFile();
const user = await seedOwner();
const organization = await seedOrganization(user.id);
const project = await seedProject(organization.id);
const reviewerPin = await seedReviewer(project.id);

await writeFile(
  DEMO_FILE,
  `${JSON.stringify(
    {
      dashboard: `${DASHBOARD_ORIGIN}/login`,
      email: EMAIL,
      password: user.password,
      projectId: project.publicId,
      reviewerLink: `${SITE_ORIGIN}/?specify`,
      reviewerPin,
    },
    null,
    2,
  )}\n`,
  { mode: 0o600 },
);
await writeSiteEnv({
  NEXT_PUBLIC_SPECIFY_PROJECT_ID: project.publicId,
  NEXT_PUBLIC_SPECIFY_ORIGIN: DASHBOARD_ORIGIN,
});

console.info(`Demo data is ready. The logins are in ${DEMO_FILE}`);
await prisma.$disconnect();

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

async function readDemoFile() {
  if (!existsSync(DEMO_FILE)) return null;
  const parsed = DemoFileSchema.safeParse(
    JSON.parse(await readFile(DEMO_FILE, "utf8")),
  );
  return parsed.success ? parsed.data : null;
}

async function seedOwner() {
  const verified = { emailVerified: true, onboardingCompleted: true };
  const { id } = await prisma.user.upsert({
    where: { email: EMAIL },
    create: {
      id: randomUUID(),
      name: "Demo owner",
      email: EMAIL,
      role: "admin",
      ...verified,
      marketingPreferences: { create: {} },
    },
    update: { role: "admin", ...verified },
    select: { id: true },
  });

  const account = await prisma.account.findFirst({
    where: { userId: id, providerId: "credential" },
    select: { id: true, password: true },
  });
  if (
    previous &&
    account?.password &&
    (await verifyPassword({
      hash: account.password,
      password: previous.password,
    }))
  ) {
    return { id, password: previous.password };
  }

  // Only the hash is stored, so a password nobody wrote down is replaced.
  const password = randomBytes(12).toString("base64url");
  const hash = await hashPassword(password);
  if (account) {
    await prisma.account.update({
      where: { id: account.id },
      data: { password: hash },
    });
  } else {
    await prisma.account.create({
      data: {
        id: randomUUID(),
        accountId: id,
        providerId: "credential",
        userId: id,
        password: hash,
      },
    });
  }
  return { id, password };
}

async function seedOrganization(userId: string) {
  const { id } = await prisma.organization.upsert({
    where: { slug: ORGANIZATION.slug },
    create: { ...ORGANIZATION, isDefault: true },
    update: {},
    select: { id: true },
  });
  const member = await prisma.member.findFirst({
    where: { organizationId: id, userId },
    select: { id: true },
  });
  if (!member) {
    await prisma.member.create({
      data: { organizationId: id, userId, role: "owner" },
    });
  }
  return { id };
}

async function seedProject(organizationId: string) {
  const existing = await prisma.project.findFirst({
    where: { organizationId, name: PROJECT_NAME },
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
      name: PROJECT_NAME,
      domain: "localhost",
      publicId: generatePublicId(),
      apiKeyHash: apiKey.hash,
      apiKeyLastFour: apiKey.lastFour,
      widgetConfig: { create: { voiceEnabled: true } },
    },
    select: { id: true, publicId: true },
  });
}

async function seedReviewer(projectId: string) {
  const existing = await prisma.reviewer.findFirst({
    where: { projectId, name: REVIEWER_NAME },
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
      name: REVIEWER_NAME,
      token: generateReviewerToken().hash,
      ...stored,
    });
  }
  return pin.pin;
}

// Keeps any other line of the site's own settings.
async function writeSiteEnv(values: Record<string, string>) {
  const current = existsSync(SITE_ENV_FILE)
    ? await readFile(SITE_ENV_FILE, "utf8")
    : "";
  const kept = current
    .split("\n")
    .filter((line) => line && !(line.split("=")[0]! in values));
  const written = Object.entries(values).map(
    ([key, value]) => `${key}=${value}`,
  );
  const next = `${[...kept, ...written].join("\n")}\n`;
  if (next !== current) await writeFile(SITE_ENV_FILE, next);
}
