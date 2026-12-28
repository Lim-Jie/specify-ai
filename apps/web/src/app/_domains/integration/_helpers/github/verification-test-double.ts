type VerificationRow = {
  id: string;
  identifier: string;
  value: string;
  expiresAt: Date;
};

type VerificationFilter = {
  id?: string;
  identifier?: string | { startsWith: string };
  expiresAt?: { lt?: Date; gt?: Date };
};

/** The `verification` table in memory, with the calls the GitHub services make. */
export function verificationTestDouble() {
  let rows: VerificationRow[] = [];

  function isMatch(row: VerificationRow, where: VerificationFilter) {
    const { id, identifier, expiresAt } = where;
    if (id !== undefined && row.id !== id) return false;
    if (typeof identifier === "string" && row.identifier !== identifier) {
      return false;
    }
    if (
      typeof identifier === "object" &&
      !row.identifier.startsWith(identifier.startsWith)
    ) {
      return false;
    }
    if (expiresAt?.lt && row.expiresAt >= expiresAt.lt) return false;
    return !(expiresAt?.gt && row.expiresAt <= expiresAt.gt);
  }

  return {
    rows: () => rows,
    clear: () => {
      rows = [];
    },
    table: {
      create: ({ data }: { data: VerificationRow }) => {
        rows.push(data);
        return Promise.resolve(data);
      },
      findFirst: ({ where }: { where: VerificationFilter }) =>
        Promise.resolve(rows.find((row) => isMatch(row, where)) ?? null),
      deleteMany: ({ where }: { where: VerificationFilter }) => {
        const kept = rows.filter((row) => !isMatch(row, where));
        const count = rows.length - kept.length;
        rows = kept;
        return Promise.resolve({ count });
      },
    },
  };
}
