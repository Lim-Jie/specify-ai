import type { createPrismaClient } from "./client";

type Adapter = Parameters<typeof createPrismaClient>[0];
type Connection = Awaited<ReturnType<Adapter["connect"]>>;
type Reply = Awaited<ReturnType<Connection["queryRaw"]>>;

// The driver's numbers for the column types a stored row holds here.
const TEXT = 7;
const JSON_TYPE = 11;

/**
 * A database that keeps every value written to it and answers each read with
 * `stored`, so a test sees both sides of the client without a server.
 */
export function createFakeAdapter(stored: Record<string, unknown> = {}) {
  const written: unknown[] = [];

  function answer(sql: string): Reply {
    const list = /(?:SELECT|RETURNING)\s+(.*?)(?:\s+FROM\s|$)/is.exec(sql)?.[1];
    const names = [...(list ?? "").matchAll(/"(\w+)"(?=\s*(?:,|$))/g)].map(
      ([, name]) => name!,
    );
    const isJson = (name: string) =>
      typeof stored[name] === "object" && stored[name] !== null;
    return {
      columnNames: names,
      columnTypes: names.map((name) => (isJson(name) ? JSON_TYPE : TEXT)),
      rows: [
        names.map((name) =>
          isJson(name) ? JSON.stringify(stored[name]) : (stored[name] ?? null),
        ),
      ],
    };
  }

  const queryable = {
    provider: "postgres" as const,
    adapterName: "fake",
    async queryRaw({ sql, args }: { sql: string; args: unknown[] }) {
      written.push(...args);
      return answer(sql);
    },
    async executeRaw({ args }: { args: unknown[] }) {
      written.push(...args);
      return 1;
    },
  };
  const connection: Connection = {
    ...queryable,
    executeScript: async () => undefined,
    dispose: async () => undefined,
    startTransaction: async () => ({
      ...queryable,
      options: { usePhantomQuery: false },
      commit: async () => undefined,
      rollback: async () => undefined,
    }),
  };
  const adapter: Adapter = {
    provider: "postgres",
    adapterName: "fake",
    connect: async () => connection,
  };
  return { adapter, written };
}
