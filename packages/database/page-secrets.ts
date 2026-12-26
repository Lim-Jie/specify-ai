import {
  createServerRedactor,
  isSecretInWords,
  redactUrl,
  withoutPageSecrets,
  withoutSecretsInLog,
  withoutSecretsInWords,
} from "@workspace/widget-core";
import { Prisma } from "./generated/prisma/client";

// A page address may hold a secret, as a reset, invite or sign-in link does.
// The Widget hides it before it sends anything, but an older Widget and a
// direct caller of the API do not, and rows saved before still hold theirs. So
// the client hides it on the way in and on the way out, by the Widget's rule.

export type PageModel =
  | "feedback"
  | "feedbackComment"
  | "voiceConversation"
  | "voiceMessage"
  | "webhookEvent"
  | "webhookAttempt";
type Row = Record<string, unknown>;
type Page = string | null;
type HideValue = (value: unknown, page: Page) => unknown;

type PageTable = {
  /** The column whose secrets the other columns may repeat. */
  page?: string;
  /** The relation whose row has that column, when it is not one of this table. */
  pageOf?: string;
  /** Whether a row has the date of its last change. */
  isDated?: boolean;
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

function learn(page: Page, isAlone?: (value: string) => boolean) {
  const secrets = createServerRedactor();
  if (page) secrets.learn(page, isAlone);
  return secrets.redactor();
}

const hideInAddress: HideValue = (address) =>
  typeof address === "string" ? redactUrl(address) : address;

const hideInLog: HideValue = (log, page) =>
  withoutSecretsInLog(log, learn(page));

/** What was said about a page, between lines a machine wrote. */
const hideInTalk: HideValue = (text, page) =>
  withoutSecretsInLog(text, learn(page, isSecretInWords));

/** What the page logged and requested. */
const hideInTrail: HideValue = (trail, page) => {
  if (!isRow(trail) || !Array.isArray(trail.network)) {
    return hideInLog(trail, page);
  }
  const network = trail.network.map((request: unknown) =>
    isRow(request)
      ? { ...request, url: hideInAddress(request.url, page) }
      : request,
  );
  return hideInLog({ ...trail, network }, page);
};

const feedback: PageTable = {
  page: "pageUrl",
  isDated: true,
  columns: {
    comment: withoutSecretsInWords,
    originalRequest: withoutSecretsInWords,
    currentState: withoutSecretsInWords,
    selector: withoutSecretsInWords,
    metadata: withoutSecretsInWords,
    customMetadata: withoutSecretsInWords,
    suggestedChanges: withoutSecretsInWords,
    recordingSteps: hideInLog,
    diagnosticTrail: hideInTrail,
    pageUrl: hideInAddress,
  },
};

/** The body of a webhook, which holds the Feedback as it was. */
const hideInPayload: HideValue = (payload) => {
  if (!isRow(payload) || !isRow(payload.data)) return payload;
  const { data } = payload;
  if (!isRow(data.feedback)) return payload;
  const safe = hideRow(feedback, data.feedback);
  return withoutSecretsInWords(
    { ...payload, data: { ...data, feedback: safe } },
    readPage(feedback, data.feedback),
  );
};

/** Every column that holds a page address, or a text that may repeat one. */
export const PAGE_TABLES: Record<PageModel, PageTable> = {
  // Before `feedback`, so that the clean-up still learns the secret of its page.
  // The service that writes a reply hides it: a query of one has no page.
  feedbackComment: {
    page: "pageUrl",
    pageOf: "feedback",
    columns: { body: withoutSecretsInWords },
  },
  feedback,
  voiceConversation: {
    isDated: true,
    columns: { startPageUrl: hideInAddress },
  },
  voiceMessage: {
    page: "pageUrl",
    columns: { text: hideInTalk, pageUrl: hideInAddress },
  },
  webhookEvent: { columns: { payload: hideInPayload } },
  // An endpoint may answer with what it was sent.
  webhookAttempt: { columns: { responseBody: hideInLog } },
};

function readPage({ page, pageOf }: PageTable, row: Row): Page {
  const holder = pageOf ? row[pageOf] : row;
  const address = page && isRow(holder) ? holder[page] : null;
  return typeof address === "string" ? address : null;
}

/** The row with the secrets of its columns hidden. */
export function hideRow(table: PageTable, row: Row): Row {
  const page = readPage(table, row);
  const safe = { ...row };
  for (const [column, hide] of Object.entries(table.columns)) {
    if (row[column] !== undefined) safe[column] = hide(row[column], page);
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
        compute: (row: Row) => hide(row[column], readPage(table, row)),
      },
    ]),
  );
}

function mapTables<T>(map: (table: PageTable) => T) {
  return Object.fromEntries(
    Object.entries(PAGE_TABLES)
      .filter(([, table]) => !table.pageOf)
      .map(([model, table]) => [model, map(table)]),
  );
}

/**
 * Hides the secrets of page addresses in every row a client writes or reads,
 * whoever asks. What does not pass here, and nothing uses for these tables: raw
 * SQL, a row written inside another model's `create` or `update`, a value given
 * as `{ set: value }`, and a relation read as `db.project.findUnique().feedback()`.
 */
export const hidePageSecrets = Prisma.defineExtension({
  name: "hide-page-secrets",
  query: mapTables(toQuery),
  result: mapTables(toResult),
  // Built from the table above, where Prisma's types want each model by name.
} as Parameters<typeof Prisma.defineExtension>[0]);
