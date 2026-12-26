import {
  createAddressRedactor,
  redactAddresses,
  redactPageUrl,
  redactUrl,
  withoutPageSecrets,
} from "@workspace/widget-core";
import { Prisma } from "./generated/prisma/client";

// A page address may hold a secret, as a reset, invite or sign-in link does.
// The Widget hides it before it sends anything, but an older Widget and a
// direct caller of the API do not, and rows saved before still hold theirs. So
// the client hides it on the way in and on the way out, by the Widget's rule.

type Row = Record<string, unknown>;
type Redact = Parameters<typeof withoutPageSecrets>[1];
type HideValue = (value: unknown, redact: Redact) => unknown;

type PageTable = {
  /** The column whose secrets the other columns may repeat. */
  page?: string;
  /**
   * What hides the secrets of each column. `page` comes last: Prisma gives a
   * column the ones before it already hidden, and nothing could be learned
   * from a hidden address.
   */
  columns: Record<string, HideValue>;
};

function isRow(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function onText(hide: (text: string) => string): HideValue {
  return (value) => (typeof value === "string" ? hide(value) : value);
}

function onEach(entries: unknown, key: string, hide: (text: string) => string) {
  if (!Array.isArray(entries)) return entries;
  return entries.map((entry: unknown) =>
    isRow(entry) && typeof entry[key] === "string"
      ? { ...entry, [key]: hide(entry[key]) }
      : entry,
  );
}

/** What a machine wrote down of a page, which names other addresses too. */
const hideInText: HideValue = (value, redact) =>
  withoutPageSecrets(withoutPageSecrets(value, redactAddresses), redact);

/** What the page logged and requested. */
const hideInTrail: HideValue = (trail, redact) => {
  if (!isRow(trail)) return trail;
  const safe = { ...trail };
  if ("console" in trail) {
    safe.console = onEach(trail.console, "message", redactAddresses);
  }
  if ("network" in trail) {
    safe.network = onEach(trail.network, "url", redactUrl);
  }
  return withoutPageSecrets(safe, redact);
};

const feedback: PageTable = {
  page: "pageUrl",
  columns: {
    comment: withoutPageSecrets,
    originalRequest: withoutPageSecrets,
    currentState: withoutPageSecrets,
    selector: withoutPageSecrets,
    metadata: withoutPageSecrets,
    customMetadata: withoutPageSecrets,
    suggestedChanges: withoutPageSecrets,
    recordingSteps: hideInText,
    diagnosticTrail: hideInTrail,
    pageUrl: onText(redactPageUrl),
  },
};

/** The body of a webhook, which holds the Feedback as it was. */
const hideInPayload: HideValue = (payload) => {
  if (!isRow(payload) || !isRow(payload.data)) return payload;
  const { data } = payload;
  if (!isRow(data.feedback)) return payload;
  const safe = hideRow(feedback, data.feedback);
  return withoutPageSecrets(
    { ...payload, data: { ...data, feedback: safe } },
    readRedact(feedback, data.feedback),
  );
};

/** Every column that holds a page address, or a text that may repeat one. */
export const PAGE_TABLES = {
  feedback,
  voiceConversation: { columns: { startPageUrl: onText(redactPageUrl) } },
  voiceMessage: {
    page: "pageUrl",
    columns: {
      text: hideInText,
      pageUrl: onText(redactPageUrl),
    },
  },
  webhookEvent: { columns: { payload: hideInPayload } },
  // An endpoint may answer with what it was sent.
  webhookAttempt: { columns: { responseBody: hideInText } },
} satisfies Record<string, PageTable>;

function readRedact({ page }: PageTable, row: Row): Redact {
  const address = page && row[page];
  if (typeof address !== "string") return null;
  const secrets = createAddressRedactor();
  secrets.learn(address);
  return secrets.redactor();
}

/** The row with the secrets of its columns hidden. */
export function hideRow(table: PageTable, row: Row): Row {
  const redact = readRedact(table, row);
  const safe = { ...row };
  for (const [column, hide] of Object.entries(table.columns)) {
    if (row[column] !== undefined) safe[column] = hide(row[column], redact);
  }
  return safe;
}

/** The arguments of a query with the secrets of what it writes hidden. */
function hideInArgs(table: PageTable, args: Row) {
  const safe = { ...args };
  // `create` and `update` are those of an upsert.
  for (const key of ["data", "create", "update"]) {
    const written = args[key];
    if (Array.isArray(written)) {
      safe[key] = written.map((row: Row) => hideRow(table, row));
    } else if (isRow(written)) {
      safe[key] = hideRow(table, written);
    }
  }
  return safe;
}

function toQuery(table: PageTable) {
  return {
    $allOperations: ({
      args,
      query,
    }: {
      args: Row;
      query: (args: Row) => Promise<unknown>;
    }) => query(hideInArgs(table, args)),
  };
}

function toResult(table: PageTable) {
  const { page, columns } = table;
  return Object.fromEntries(
    Object.entries(columns).map(([column, hide]) => [
      column,
      {
        needs: { [column]: true, ...(page && { [page]: true }) },
        compute: (row: Row) => hide(row[column], readRedact(table, row)),
      },
    ]),
  );
}

function mapTables<T>(map: (table: PageTable) => T) {
  return Object.fromEntries(
    Object.entries(PAGE_TABLES).map(([model, table]) => [model, map(table)]),
  );
}

/**
 * Hides the secrets of page addresses in every row a client writes or reads,
 * whoever asks. Raw SQL does not pass here, nor does a row written inside
 * another model's `create` or `update`.
 */
export const hidePageSecrets = Prisma.defineExtension({
  name: "hide-page-secrets",
  query: mapTables(toQuery),
  result: mapTables(toResult),
  // Built from the table above, where Prisma's types want each model by name.
} as Parameters<typeof Prisma.defineExtension>[0]);
