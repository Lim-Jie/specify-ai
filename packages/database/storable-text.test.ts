import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createPrismaClient } from "./client";
import { createFakeAdapter } from "./fake-adapter";
import { Prisma } from "./generated/prisma/client";

const HALF_EMOJI = "\u{1F600}".slice(0, 1);
const BROKEN = {
  comment: "The logo\0 is too small",
  metadata: { nearbyText: `Save ${HALF_EMOJI}...`, [`a${HALF_EMOJI}`]: 1 },
  customMetadata: { plan: `Pro ${HALF_EMOJI}` },
  diagnosticTrail: {
    console: [{ level: "log", message: "\0virtual:module", timestamp: 1 }],
    network: [],
  },
};
const FEEDBACK = {
  ...BROKEN,
  projectId: "p",
  reviewerId: "r",
  pageUrl: "https://app.example/",
};

type Db = ReturnType<typeof createPrismaClient>;

describe("text that Postgres cannot store", () => {
  for (const [name, write] of Object.entries({
    create: (db) => db.feedback.create({ data: FEEDBACK }),
    createMany: (db) => db.feedback.createMany({ data: [FEEDBACK] }),
    updateMany: (db) => db.feedback.updateMany({ data: BROKEN }),
    upsert: (db) =>
      db.feedback.upsert({
        where: { id: "f" },
        create: FEEDBACK,
        update: BROKEN,
      }),
    "a transaction": (db) =>
      db.$transaction((tx) => tx.feedback.create({ data: FEEDBACK })),
  } satisfies Record<string, (db: Db) => Promise<unknown>>)) {
    test(`is made storable by ${name}`, async () => {
      const { adapter, written } = createFakeAdapter({ id: "f" });
      await write(createPrismaClient(adapter));
      assert.ok(written.includes("The logo is too small"));
      assert.ok(
        written.includes(JSON.stringify({ nearbyText: "Save ...", a: 1 })),
      );
      assert.ok(written.includes(JSON.stringify({ plan: "Pro " })));
      assert.ok(
        written.some(
          (value) =>
            typeof value === "string" && value.includes('"virtual:module"'),
        ),
      );
    });
  }

  test("is made storable in a row of any other table", async () => {
    const { adapter, written } = createFakeAdapter({ id: "c" });
    await createPrismaClient(adapter).feedbackComment.create({
      data: {
        body: "Done\0.",
        authorKind: "member",
        feedback: { connect: { id: "f" } },
      },
      select: { id: true },
    });
    assert.ok(written.includes("Done."));
  });
});

test("a secret of the page is hidden although such a character splits it", async () => {
  const { adapter, written } = createFakeAdapter({ id: "f" });
  await createPrismaClient(adapter).feedback.create({
    data: {
      ...FEEDBACK,
      pageUrl: "https://app.example/reset?token=4f1a9c0be27d",
      comment: `It shows ${["4f1a9c", "0be2", "7d"].join("\0")}`,
      metadata: { nearbyText: ["4f1a9c", "0be27d"].join(HALF_EMOJI) },
    },
    select: { id: true },
  });
  assert.doesNotMatch(JSON.stringify(written), /4f1a9c0be27d/);
});

test("any other value is written as it was given", async () => {
  const { adapter, written } = createFakeAdapter({ id: "f" });
  const createdAt = new Date("2027-01-02T03:04:05.000Z");
  const metadata = {
    nearbyText: "Gr\u00fc\u00dfe \u{1F468}\u200D\u{1F4BB}",
    n: 1.5,
    none: null,
  };
  await createPrismaClient(adapter).feedback.create({
    data: {
      ...FEEDBACK,
      comment: "Line one\nline two \u{1F600}",
      metadata,
      customMetadata: Prisma.DbNull,
      createdAt,
    },
    select: { id: true },
  });
  assert.ok(written.includes("Line one\nline two \u{1F600}"));
  assert.ok(written.includes(JSON.stringify(metadata)));
  assert.ok(
    written.some(
      (value) => new Date(String(value)).getTime() === createdAt.getTime(),
    ),
  );
});
