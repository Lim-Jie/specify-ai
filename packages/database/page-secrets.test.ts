import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { createPrismaClient } from "./client";
import { createFakeAdapter } from "./fake-adapter";
import { Prisma } from "./generated/prisma/client";
import { PAGE_TABLES } from "./page-secrets";

const SECRET = "4f1a9c0be27d";
const PAGE = `https://app.example/reset?token=${SECRET}&step=2`;
const HIDDEN_PAGE = "https://app.example/reset?token=%5Bredacted%5D&step=2";

// What a Widget from before it hid them sends: every column repeats the secret.
const FEEDBACK = {
  pageUrl: PAGE,
  comment: `The form at ${PAGE} is empty`,
  originalRequest: `it shows ${SECRET}`,
  currentState: `The page shows ${SECRET}.`,
  selector: `[name="${SECRET}"]`,
  metadata: {
    nearbyText: `Code: ${SECRET}`,
    selection: { x: 1 },
    [`visit ${SECRET}`]: 1,
  },
  customMetadata: { page: PAGE, plan: "pro" },
  suggestedChanges: [{ kind: "text", from: SECRET, to: "Hello" }],
  recordingSteps: {
    steps: [
      { label: `a "${PAGE}"` },
      { label: 'a "https://app.example/me?jwt=abc"' },
    ],
  },
  diagnosticTrail: {
    console: [
      { level: "error", message: `No route matched /reset?token=${SECRET}` },
      { level: "log", message: "GET https://api.example/me?jwt=abc 401" },
    ],
    network: [
      { url: `/collect?page=${encodeURIComponent(PAGE)}`, status: 204 },
      { url: "https://api.example/me?api_key=abc&id=7", status: 200 },
    ],
  },
};
const FEEDBACK_COLUMNS = Object.keys(FEEDBACK);

// A row read through an extension is a proxy, which `deepEqual` tells apart.
const toJson = (row: unknown): unknown => JSON.parse(JSON.stringify(row));

const VISIBLE = /4f1a9c0be27d|jwt=abc|api_key=abc/;

function select(columns: string[]) {
  return Object.fromEntries(columns.map((column) => [column, true]));
}

describe("a page secret written through the client", () => {
  const data = { ...FEEDBACK, projectId: "p", reviewerId: "r" };

  for (const [name, write] of Object.entries({
    create: (db: ReturnType<typeof createPrismaClient>) =>
      db.feedback.create({ data, select: { id: true } }),
    createMany: (db) => db.feedback.createMany({ data: [data] }),
    updateMany: (db) => db.feedback.updateMany({ data: FEEDBACK }),
    upsert: (db) =>
      db.feedback.upsert({
        where: { id: "f" },
        create: data,
        update: FEEDBACK,
        select: { id: true },
      }),
    "a batch": (db) =>
      db.$transaction([db.feedback.create({ data, select: { id: true } })]),
    "a transaction": (db) =>
      db.$transaction((tx) =>
        tx.feedback.create({ data, select: { id: true } }),
      ),
  } satisfies Record<
    string,
    (db: ReturnType<typeof createPrismaClient>) => Promise<unknown>
  >)) {
    test(`is hidden from the database by ${name}`, async () => {
      const { adapter, written } = createFakeAdapter({ id: "f" });
      await write(createPrismaClient(adapter));
      const sent = JSON.stringify(written);
      assert.doesNotMatch(sent, VISIBLE);
      assert.ok(written.includes(HIDDEN_PAGE));
      assert.match(sent, /plan.*pro/);
    });
  }

  test("is hidden in a conversation, its messages and a webhook", async () => {
    const { adapter, written } = createFakeAdapter({ id: "x" });
    const db = createPrismaClient(adapter);
    await db.voiceConversation.create({
      data: { projectId: "p", reviewerId: "r", startPageUrl: PAGE },
      select: { id: true },
    });
    await db.voiceMessage.createMany({
      data: [
        {
          id: "m",
          conversationId: "c",
          role: "tool",
          text: "Opened https://app.example/invite?invite_token=abc",
          pageUrl: PAGE,
          at: new Date(),
        },
      ],
    });
    await db.webhookEvent.create({
      data: {
        publicId: "evt_1",
        type: "feedback.created",
        occurredAt: new Date(),
        organizationId: "o",
        payload: { id: "evt_1", data: { feedback: FEEDBACK } },
      },
      select: { id: true },
    });
    await db.webhookAttempt.create({
      data: {
        deliveryId: "d",
        requestHeaders: {},
        responseBody: `{"received":"${PAGE}"}`,
      },
      select: { id: true },
    });
    const sent = JSON.stringify(written);
    assert.doesNotMatch(sent, VISIBLE);
    assert.doesNotMatch(sent, /invite_token=abc/);
    assert.match(sent, /evt_1/);
  });
});

describe("a page secret saved before", () => {
  test("is hidden in every column that is read", async () => {
    const db = createPrismaClient(createFakeAdapter(FEEDBACK).adapter);
    const row = await db.feedback.findFirst({
      select: select(FEEDBACK_COLUMNS),
    });
    assert.deepEqual(Object.keys(row!).sort(), [...FEEDBACK_COLUMNS].sort());
    assert.doesNotMatch(JSON.stringify(row), VISIBLE);
    assert.equal(row!.pageUrl, HIDDEN_PAGE);
  });

  for (const column of FEEDBACK_COLUMNS) {
    test(`is hidden when only ${column} is read`, async () => {
      const db = createPrismaClient(createFakeAdapter(FEEDBACK).adapter);
      const row = await db.feedback.findFirst({ select: select([column]) });
      assert.deepEqual(Object.keys(row!), [column]);
      assert.doesNotMatch(JSON.stringify(row), VISIBLE);
    });
  }

  test("is hidden however the row is asked for", async () => {
    const db = createPrismaClient(
      createFakeAdapter({ id: "f", feedbackId: "f", ...FEEDBACK }).adapter,
    );
    const rows = [
      await db.feedback.findFirst({ omit: { id: true } }),
      await db.feedback.updateManyAndReturn({
        data: { status: "resolved" },
        select: { comment: true },
      }),
      await db.feedbackComment.findFirst({
        select: { feedback: { select: select(FEEDBACK_COLUMNS) } },
      }),
    ];
    for (const row of rows.map((read) => JSON.stringify(read))) {
      assert.match(row, /token=%5Bredacted%5D/);
      assert.doesNotMatch(row, VISIBLE);
    }
  });

  test("is hidden in a conversation, its messages and a webhook", async () => {
    const stored = {
      startPageUrl: PAGE,
      pageUrl: PAGE,
      text: `Opened ${PAGE}`,
      payload: { data: { feedback: FEEDBACK }, omitted: [] },
      responseBody: `{"received":"${PAGE}"}`,
    };
    const db = createPrismaClient(createFakeAdapter(stored).adapter);
    const conversation = await db.voiceConversation.findFirst({
      select: { startPageUrl: true },
    });
    assert.equal(conversation?.startPageUrl, HIDDEN_PAGE);
    const rows = [
      await db.voiceMessage.findFirst({ select: { text: true } }),
      await db.voiceMessage.findFirst({ select: { pageUrl: true } }),
      await db.webhookEvent.findFirst({ select: { payload: true } }),
      await db.webhookAttempt.findFirst({ select: { responseBody: true } }),
    ];
    assert.doesNotMatch(JSON.stringify(rows), VISIBLE);
  });

  test("is hidden in a message that repeats it without the address", async () => {
    const stored = { pageUrl: PAGE, text: `Typed ${SECRET} there` };
    const db = createPrismaClient(createFakeAdapter(stored).adapter);
    const row = await db.voiceMessage.findFirst({
      select: { pageUrl: true, text: true },
    });
    assert.deepEqual(toJson(row), {
      pageUrl: HIDDEN_PAGE,
      text: "Typed [redacted] there",
    });
  });
});

test("a secret in the path of a page is hidden on the way in and out", async () => {
  const page = `https://app.example/invite/${SECRET}`;
  const row = {
    pageUrl: `${page}?team=7`,
    comment: `${page} is empty, see https://other.example/invite/c81e728d9d4c`,
    metadata: { nearbyText: `Code: ${SECRET}` },
  };
  const { adapter, written } = createFakeAdapter({ id: "f", ...row });
  const db = createPrismaClient(adapter);
  await db.feedback.create({
    data: { ...row, projectId: "p", reviewerId: "r" },
    select: { id: true },
  });
  assert.doesNotMatch(JSON.stringify(written), VISIBLE);
  assert.ok(
    written.includes(`https://app.example/invite/%5Bredacted%5D?team=7`),
  );

  const read = await db.feedback.findFirst({
    select: select(Object.keys(row)),
  });
  assert.doesNotMatch(JSON.stringify(read), VISIBLE);
  assert.match(JSON.stringify(read), /other\.example\/invite\/c81e728d9d4c/);
});

test("a row without a secret is written and read as it is", async () => {
  const plain = {
    pageUrl: "https://shop.example/search?q=a%20b&code=A1&specify#reviews",
    comment: "The token= field is empty",
    metadata: { nearbyText: "Total", n: 1.5, none: null },
    diagnosticTrail: { console: [], network: [{ url: "/a?id=1" }] },
  };
  const { adapter, written } = createFakeAdapter({ id: "f", ...plain });
  const db = createPrismaClient(adapter);
  await db.feedback.create({
    data: { ...plain, projectId: "p", reviewerId: "r" },
    select: { id: true },
  });
  assert.ok(written.includes(plain.pageUrl));
  assert.ok(written.includes(plain.comment));
  assert.ok(written.includes(JSON.stringify(plain.diagnosticTrail)));

  const cleared = createFakeAdapter();
  await createPrismaClient(cleared.adapter).feedback.updateMany({
    data: { diagnosticTrail: Prisma.DbNull },
  });
  assert.equal(cleared.written[0], null);

  const row = await db.feedback.findFirst({
    select: select(Object.keys(plain)),
  });
  assert.deepEqual(toJson(row), plain);
});

test("what a person wrote keeps its words and its other links", async () => {
  const words = {
    pageUrl:
      "https://app.example/login?auth=required&email=ana@shop.example&token=abc",
    comment:
      "A name is required, ask ana@shop.example or see https://docs.example/?token=abc",
    metadata: { nearbyText: "required" },
  };
  const event = {
    reviewer: { email: "ana@shop.example" },
    data: { feedback: words },
  };
  const { adapter, written } = createFakeAdapter({ ...words, payload: event });
  const db = createPrismaClient(adapter);
  await db.feedback.create({
    data: { ...words, projectId: "p", reviewerId: "r" },
    select: { id: true },
  });
  assert.ok(written.includes(words.comment));

  const row = await db.feedback.findFirst({
    select: { comment: true, metadata: true },
  });
  assert.equal(row?.comment, words.comment);
  assert.deepEqual(toJson(row?.metadata), words.metadata);
  const saved = await db.webhookEvent.findFirst({ select: { payload: true } });
  assert.deepEqual(toJson(saved?.payload), {
    ...event,
    data: {
      feedback: {
        ...words,
        pageUrl:
          "https://app.example/login?auth=%5Bredacted%5D&email=%5Bredacted%5D&token=%5Bredacted%5D",
      },
    },
  });
});

test("the address of a page in an edited comment is hidden once the page's own is", async () => {
  const db = createPrismaClient(
    createFakeAdapter({ pageUrl: HIDDEN_PAGE, comment: `Fixed at ${PAGE}` })
      .adapter,
  );
  const row = await db.feedback.findFirst({ select: { comment: true } });
  assert.equal(row?.comment, `Fixed at ${HIDDEN_PAGE}`);
});

test("a value that is no address, or no text, is left alone", async () => {
  const odd = {
    pageUrl: "/reset?token=abc",
    metadata: [1, null, "x"],
    diagnosticTrail: { console: "none", network: [null, { status: 1 }] },
  };
  const db = createPrismaClient(createFakeAdapter(odd).adapter);
  const row = await db.feedback.findFirst({
    select: { ...select(Object.keys(odd)), comment: true },
  });
  assert.deepEqual(toJson(row), {
    ...odd,
    pageUrl: "/reset?token=%5Bredacted%5D",
    comment: null,
  });
});

test("every page address in the schema is hidden", () => {
  const folder = new URL("./schema/", pathToFileURL(__filename));
  const schema = readdirSync(folder)
    .map((file) => readFileSync(new URL(file, folder), "utf8"))
    .join("\n");
  const addresses = [...schema.matchAll(/^model (\w+) \{(.*?)^\}/gms)].flatMap(
    ([, model = "", body = ""]) =>
      [...body.matchAll(/^ {2}(\w*page_?url\w*)\s/gim)].map(
        ([, column]) => `${model[0]!.toLowerCase()}${model.slice(1)}.${column}`,
      ),
  );
  assert.ok(addresses.includes("voiceConversation.startPageUrl"));

  const hidden = Object.entries(PAGE_TABLES).flatMap(([model, { columns }]) =>
    Object.keys(columns).map((column) => `${model}.${column}`),
  );
  assert.deepEqual(
    addresses.filter((address) => !hidden.includes(address)),
    [],
  );
});
