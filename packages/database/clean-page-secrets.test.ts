import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { cleanPageSecrets, type PageRows } from "./clean-page-secrets";
import { PAGE_TABLES, type PageModel } from "./page-secrets";

type Row = Record<string, unknown> & { id: string };
type Tables = Partial<Record<PageModel, Row[]>>;

const SECRET = "4f1a9c0be27d";
const PAGE = `https://app.example/reset?token=${SECRET}`;
const HIDDEN_PAGE = "https://app.example/reset?token=%5Bredacted%5D";
// Of another page: its author wrote it, and it stays.
const LINK = "See https://docs.example/start?token=abc";
const SAVED_AT = new Date("2026-03-01T10:00:00.000Z");

function feedback(id: string, values: Record<string, unknown> = {}): Row {
  return {
    id,
    updatedAt: SAVED_AT,
    comment: "The form is empty",
    pageUrl: "https://app.example/cart?item=12",
    diagnosticTrail: { console: [], network: [] },
    ...values,
  };
}

/** Tables in memory that answer the queries of the clean-up as Postgres would. */
function createRows(tables: Tables) {
  const matches = (row: Row, where: Record<string, unknown> = {}) =>
    Object.entries(where).every(([column, filter]) => {
      const value = row[column];
      if (typeof filter !== "object" || filter instanceof Date) {
        return JSON.stringify(value) === JSON.stringify(filter);
      }
      const { gt, in: ids, equals } = filter as Record<string, unknown>;
      if (gt !== undefined) return String(value) > String(gt);
      if (Array.isArray(ids)) return ids.includes(value);
      return JSON.stringify(value) === JSON.stringify(equals);
    });
  const calls = { reads: 0, writes: 0 };
  const rows = Object.fromEntries(
    Object.keys(PAGE_TABLES).map((model) => {
      const table = tables[model as keyof Tables] ?? [];
      return [
        model,
        {
          async findMany({ select, where, take }: Record<string, unknown>) {
            calls.reads += 1;
            return table
              .filter((row) => matches(row, where as Row))
              .sort((a, b) => a.id.localeCompare(b.id))
              .slice(0, (take as number | undefined) ?? table.length)
              .map((row) =>
                Object.fromEntries(
                  Object.keys(select as object).map((column) => [
                    column,
                    row[column] ?? null,
                  ]),
                ),
              );
          },
          async updateMany({ where, data }: Record<string, unknown>) {
            calls.writes += 1;
            const found = table.filter((row) => matches(row, where as Row));
            for (const row of found) Object.assign(row, data);
            return { count: found.length };
          },
        },
      ];
    }),
  ) as PageRows;
  return { rows, calls };
}

async function run(rows: PageRows, apply: boolean, batchSize?: number) {
  const lines: string[] = [];
  const total = await cleanPageSecrets(rows, {
    apply,
    batchSize,
    report: (line) => lines.push(line),
  });
  return { total, output: lines.join("\n") };
}

function oldTables(): Required<Tables> {
  return {
    feedback: [
      feedback("f1"),
      feedback("f2", {
        pageUrl: PAGE,
        comment: `See ${PAGE}`,
        issueLink: { id: "i1" },
        recording: { id: "a1" },
      }),
      feedback("f3", { pageUrl: null }),
      feedback("f4", {
        diagnosticTrail: { console: [], network: [{ url: "/me?jwt=abc" }] },
      }),
      feedback("f5", { pageUrl: HIDDEN_PAGE }),
    ],
    feedbackComment: [
      {
        id: "r1",
        body: `Still at ${PAGE}`,
        feedback: { pageUrl: HIDDEN_PAGE },
      },
      { id: "r2", body: LINK, feedback: { pageUrl: null } },
    ],
    voiceConversation: [{ id: "c1", updatedAt: SAVED_AT, startPageUrl: PAGE }],
    voiceMessage: [{ id: "m1", text: `Opened ${PAGE}`, pageUrl: null }],
    webhookEvent: [
      { id: "e1", payload: { data: { feedback: { pageUrl: PAGE } } } },
      { id: "e2", payload: null },
    ],
    webhookAttempt: [{ id: "t1", responseBody: `got ${PAGE}` }],
  };
}

describe("cleanPageSecrets", () => {
  test("only reports by default, with ids and counts and no address", async () => {
    const tables = oldTables();
    const { rows, calls } = createRows(tables);

    const { total, output } = await run(rows, false);

    assert.deepEqual(total, { checked: 12, found: 7, hidden: 0 });
    assert.equal(calls.writes, 0);
    assert.deepEqual(tables, oldTables());
    assert.match(
      output,
      /^ {2}f2 {2}comment, pageUrl {2}\(also in: Recording, GitHub\)$/m,
    );
    assert.match(output, /^ {2}f4 {2}diagnosticTrail$/m);
    // A reply may repeat the secret of a page that is hidden after it.
    assert.match(output, /feedbackComment:.*\nfeedback:/s);
    assert.match(output, /^ {2}5 checked, 2 with a secret$/m);
    assert.doesNotMatch(output, /https?:|app\.example|4f1a9c0be27d|abc/);
  });

  test("hides every secret, then finds none", async () => {
    const tables = oldTables();
    const { rows, calls } = createRows(tables);

    const { total, output } = await run(rows, true);

    assert.deepEqual(total, { checked: 12, found: 7, hidden: 7 });
    assert.doesNotMatch(JSON.stringify(tables), /4f1a9c0be27d|jwt=abc/);
    assert.deepEqual(
      tables.feedbackComment.map(({ body }) => body),
      [`Still at ${HIDDEN_PAGE}`, LINK],
    );
    assert.equal(tables.feedback[1]!.comment, `See ${HIDDEN_PAGE}`);
    assert.equal(tables.feedback[1]!.updatedAt, SAVED_AT);
    assert.match(output, /^ {2}5 checked, 2 with a secret, 2 hidden$/m);
    assert.doesNotMatch(output, /https?:|app\.example|4f1a9c0be27d|abc/);

    const writes = calls.writes;
    const again = await run(rows, true);
    assert.deepEqual(again.total, { checked: 12, found: 0, hidden: 0 });
    assert.equal(calls.writes, writes);
  });

  test("goes through every row, a batch at a time", async () => {
    const ids = Array.from({ length: 7 }, (_, i) => `f${i}`);
    const tables = {
      feedback: ids.map((id) => feedback(id, { pageUrl: PAGE })),
    };
    for (const batchSize of [1, 3, 7, 8]) {
      const { rows } = createRows(structuredClone(tables));
      const { total } = await run(rows, true, batchSize);
      assert.deepEqual(total, { checked: 7, found: 7, hidden: 7 });
    }
  });

  for (const [name, change] of Object.entries({
    "in what it hides": { comment: `Fixed, see ${PAGE}` },
    // As a Member's change of the status, which the hidden columns do not show.
    elsewhere: { updatedAt: new Date("2026-03-02T10:00:00.000Z") },
  })) {
    test(`leaves a row alone that was changed ${name} meanwhile`, async () => {
      const tables = {
        feedback: [feedback("f1", { pageUrl: PAGE, comment: `See ${PAGE}` })],
      };
      const { rows } = createRows(tables);
      const { updateMany } = rows.feedback;
      rows.feedback.updateMany = (args) => {
        Object.assign(tables.feedback[0]!, change);
        return updateMany(args);
      };

      const { total, output } = await run(rows, true);

      assert.deepEqual(total, { checked: 1, found: 1, hidden: 0 });
      assert.deepEqual(tables.feedback, [
        feedback("f1", { pageUrl: PAGE, comment: `See ${PAGE}`, ...change }),
      ]);
      assert.match(output, /f1 {2}comment, pageUrl {2}changed meanwhile/);
    });
  }
});
