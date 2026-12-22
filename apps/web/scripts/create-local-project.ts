// Creates a project in the local development database, with the widget and the
// voice assistant on and a user who has a PIN, and prints the project ID and
// the PIN. Safe to run again: a project of the same name is kept.
//
//   pnpm --filter web create:local-project "Acme site" [--organization <slug>]

import { parseArgs } from "node:util";
import { LOCAL_SITE_URL } from "../src/app/_domains/project/_helpers/normalize-site-url";
import { prisma, seedProject, seedReviewer } from "./local-database";

const DASHBOARD_ORIGIN = "http://localhost:3100";
const REVIEWER_NAME = "Developer";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { organization: { type: "string" } },
});
const name = positionals.join(" ").trim();
if (!name) {
  fail('Name the project: pnpm --filter web create:local-project "Acme site"');
}

const organization = await findOrganization(values.organization);
const project = await seedProject(organization.id, name, LOCAL_SITE_URL);
const pin = await seedReviewer(project.id, REVIEWER_NAME);

console.info(`Project ID    ${project.publicId}
PIN           ${pin}
Dashboard     ${DASHBOARD_ORIGIN}, in the organization ${organization.name}

The widget and the voice assistant are on. The PIN belongs to the user ${REVIEWER_NAME}.`);
await prisma.$disconnect();

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

// The organization the dashboard shows is the one to put it in. With only one,
// there is nothing to ask.
async function findOrganization(slug: string | undefined) {
  const organizations = await prisma.organization.findMany({
    where: slug === undefined ? {} : { slug },
    select: { id: true, name: true, slug: true },
    orderBy: { createdAt: "asc" },
  });
  const [only] = organizations;
  if (organizations.length === 1 && only) return only;
  if (slug !== undefined) fail(`No organization has the slug ${slug}.`);
  if (!only) {
    fail(
      `There is no organization yet. Sign up at ${DASHBOARD_ORIGIN} first, or run pnpm dev:all, which creates a demo one.`,
    );
  }
  const choices = organizations
    .map((organization) => `  ${organization.slug}  (${organization.name})`)
    .join("\n");
  fail(
    `There is more than one organization. Choose the one you sign in to, and run this again with --organization <slug>:\n${choices}`,
  );
}
