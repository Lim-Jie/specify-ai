import { hideRow, PAGE_TABLES, type PageModel } from "./page-secrets";

type Row = Record<string, unknown> & { id: string };

/** What this uses of a client. */
export type PageRows = Record<
  PageModel,
  {
    findMany(args: Record<string, unknown>): Promise<Row[]>;
    updateMany(args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<{ count: number }>;
  }
>;

// The page went there with its address whole, where this cannot reach.
const COPIES = {
  recording: "Recording",
  issueLink: "GitHub",
  linearIssueLink: "Linear",
  jiraIssueLink: "Jira",
  trelloIssueLink: "Trello",
  slackMessage: "Slack",
};

const MODELS = Object.keys(PAGE_TABLES) as PageModel[];
// A Diagnostic Trail may hold hundreds of kilobytes.
const BATCH_SIZE = 100;

function selectColumns(model: PageModel) {
  const { columns, page = "", pageOf, isDated } = PAGE_TABLES[model];
  return {
    id: true,
    ...(isDated && { updatedAt: true }),
    ...(pageOf && { [pageOf]: { select: { [page]: true } } }),
    ...Object.fromEntries(Object.keys(columns).map((column) => [column, true])),
  };
}

function readChanges(model: PageModel, row: Row) {
  const safe = hideRow(PAGE_TABLES[model], row);
  return Object.entries(safe).filter(
    ([column, value]) => JSON.stringify(value) !== JSON.stringify(row[column]),
  );
}

/** Whether it was hidden: not when the row was edited or deleted meanwhile. */
async function hideInRow(
  { updateMany }: PageRows[PageModel],
  row: Row,
  changes: [string, unknown][],
) {
  const { id, updatedAt } = row;
  // Hiding a secret is no news of the Feedback, so its date stays.
  const kept = updatedAt === undefined ? {} : { updatedAt };
  const { count } = await updateMany({
    where: {
      id,
      ...kept,
      ...Object.fromEntries(
        changes.map(([column]) => [column, { equals: row[column] }]),
      ),
    },
    data: { ...Object.fromEntries(changes), ...kept },
  });
  return count === 1;
}

async function listCopies(rows: PageRows, ids: string[]) {
  const found = await rows.feedback.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      ...Object.fromEntries(
        Object.keys(COPIES).map((copy) => [copy, { select: { id: true } }]),
      ),
    },
  });
  return new Map(
    found.map((row) => [
      row.id,
      Object.entries(COPIES).flatMap(([copy, name]) =>
        row[copy] ? [name] : [],
      ),
    ]),
  );
}

/**
 * Finds the rows saved with a secret of their page's address, and hides it when
 * `apply` is set. The rule is the one the client applies to every row it reads.
 * It reports counts, ids and column names, never what a row holds. Safe to stop
 * and to run again: a row that holds no secret is left alone.
 *
 * `rows` is a client without that rule, which would hide what this looks for.
 */
export async function cleanPageSecrets(
  rows: PageRows,
  {
    apply,
    report,
    batchSize = BATCH_SIZE,
  }: { apply: boolean; report: (line: string) => void; batchSize?: number },
) {
  const total = { checked: 0, found: 0, hidden: 0 };
  for (const model of MODELS) {
    const select = selectColumns(model);
    const count = { checked: 0, found: 0, hidden: 0 };
    let after: string | undefined;
    report(`${model}:`);
    for (;;) {
      const batch = await rows[model].findMany({
        select,
        orderBy: { id: "asc" },
        take: batchSize,
        ...(after !== undefined && { where: { id: { gt: after } } }),
      });
      const found = batch
        .map((row) => ({ row, changes: readChanges(model, row) }))
        .filter(({ changes }) => changes.length > 0);
      const copies =
        model === "feedback" && found.length > 0
          ? await listCopies(
              rows,
              found.map(({ row }) => row.id),
            )
          : null;
      for (const { row, changes } of found) {
        const isHidden = apply && (await hideInRow(rows[model], row, changes));
        if (isHidden) count.hidden += 1;
        const names = changes.map(([column]) => column).join(", ");
        const sent = copies?.get(row.id) ?? [];
        report(
          `  ${row.id}  ${names}` +
            (sent.length > 0 ? `  (also in: ${sent.join(", ")})` : "") +
            (apply && !isHidden ? "  changed meanwhile, left alone" : ""),
        );
      }
      count.checked += batch.length;
      count.found += found.length;
      after = batch.at(-1)?.id;
      if (batch.length < batchSize) break;
    }
    report(
      `  ${count.checked} checked, ${count.found} with a secret` +
        (apply ? `, ${count.hidden} hidden` : ""),
    );
    total.checked += count.checked;
    total.found += count.found;
    total.hidden += count.hidden;
  }
  return total;
}
