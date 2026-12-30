type Row = Record<string, unknown>;
type Args = { where?: Row; data?: Row; create?: Row; update?: Row };

type AssistantState = {
  /** Of the person who asks, or null for somebody outside the Organization. */
  role: string | null;
  organization: Row;
  connections: Row[];
  chatGpt: Row | null;
  attempts: Row[];
  speechKey: Row | null;
  settings: Row | null;
};

export const CREATED_AT = new Date("2026-12-22T10:00:00.000Z");

/** A stored connection, with what a test does not care about filled in. */
export function connectionRow(kind: string, provider: string, more: Row = {}) {
  return {
    kind,
    provider,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ciphertext: null,
    lastFour: null,
    baseUrl: null,
    model: null,
    ...more,
  };
}

/**
 * What one Organization's assistant is stored as, in memory, with the calls the
 * services make on it: a test reads `state` to see what is left behind.
 *
 * Test-only module: nothing under `src/` imports it at runtime.
 */
export function makeAssistantDb(initial: Partial<AssistantState> = {}) {
  const state: AssistantState = {
    role: "owner",
    organization: {},
    connections: [],
    chatGpt: null,
    attempts: [],
    speechKey: null,
    settings: null,
    ...initial,
  };

  const isMatch = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, wanted]) => {
      if (["organizationId", "id"].includes(key)) return true;
      if (wanted === null || typeof wanted !== "object") {
        return (row[key] ?? null) === wanted;
      }
      const { gt, lte } = wanted as { gt?: Date; lte?: Date };
      const value = row[key] as Date;
      return (!gt || value > gt) && (!lte || value <= lte);
    });
  const connectionOf = (where: Row = {}) => {
    const key = where.organizationId_kind_provider ?? where;
    return state.connections.filter((row) => isMatch(row, key as Row));
  };
  const answer = <T>(value: T) => Promise.resolve(value);

  const db = {
    member: {
      findFirst: ({ where }: { where: { role?: { in: string[] } } }) =>
        answer(
          state.role && (where.role?.in.includes(state.role) ?? true)
            ? { id: "member_1", role: state.role }
            : null,
        ),
    },
    organization: {
      findUnique: () =>
        answer({
          aiConnectionInUse: null,
          claudeSubscriptionRemovedAt: null,
          ...state.organization,
          aiConnections: state.connections,
          chatGptSignIn: state.chatGpt,
          speechKey: state.speechKey,
        }),
      update: ({ data }: Args) =>
        answer(Object.assign(state.organization, data)),
      updateMany: ({ where, data }: Args) => {
        const isHit = isMatch(state.organization, where);
        if (isHit) Object.assign(state.organization, data);
        return answer({ count: isHit ? 1 : 0 });
      },
    },
    aiConnection: {
      findUnique: ({ where }: Args) => answer(connectionOf(where)[0] ?? null),
      upsert: ({ where, create, update }: Args) => {
        const [found] = connectionOf(where);
        if (found) return answer(Object.assign(found, update));
        const { kind, provider, ...more } = create as Record<string, string>;
        const row = connectionRow(kind ?? "", provider ?? "", more);
        state.connections.push(row);
        return answer(row);
      },
      updateMany: ({ where, data }: Args) => {
        const rows = connectionOf(where);
        for (const row of rows) Object.assign(row, data);
        return answer({ count: rows.length });
      },
      deleteMany: ({ where }: Args) => {
        const gone = connectionOf(where);
        state.connections = state.connections.filter(
          (row) => !gone.includes(row),
        );
        return answer({ count: gone.length });
      },
    },
    chatGptSignIn: {
      findUnique: () => answer(state.chatGpt),
      upsert: ({ create, update }: Args) => {
        state.chatGpt = state.chatGpt
          ? { ...state.chatGpt, ...update }
          : { ...create };
        return answer(state.chatGpt);
      },
      update: ({ data }: Args) => {
        state.chatGpt = { ...state.chatGpt, ...data };
        return answer(state.chatGpt);
      },
      updateMany: ({ data }: Args) => {
        if (state.chatGpt) state.chatGpt = { ...state.chatGpt, ...data };
        return answer({ count: state.chatGpt ? 1 : 0 });
      },
      deleteMany: () => {
        state.chatGpt = null;
        return answer({ count: 1 });
      },
    },
    chatGptSignInAttempt: {
      findUnique: ({ where }: Args) =>
        answer(state.attempts.find((row) => isMatch(row, where)) ?? null),
      create: ({ data }: Args) => answer(state.attempts.push({ ...data })),
      deleteMany: ({ where }: Args) => {
        const gone = state.attempts.filter((row) => isMatch(row, where));
        state.attempts = state.attempts.filter((row) => !gone.includes(row));
        return answer({ count: gone.length });
      },
    },
    speechKey: {
      findUnique: () => answer(state.speechKey),
      upsert: ({ create, update }: Args) => {
        state.speechKey = state.speechKey
          ? { ...state.speechKey, ...update }
          : { updatedAt: CREATED_AT, ...create };
        return answer(state.speechKey);
      },
      deleteMany: () => {
        state.speechKey = null;
        return answer({ count: 1 });
      },
    },
    voiceSettings: {
      findUnique: () => answer(state.settings),
      upsert: ({ create, update }: Args) => {
        state.settings = state.settings
          ? { ...state.settings, ...update }
          : { ...create };
        return answer(state.settings);
      },
      updateMany: ({ where, data }: Args) => {
        const isHit = state.settings !== null && isMatch(state.settings, where);
        if (isHit) state.settings = { ...state.settings, ...data };
        return answer({ count: isHit ? 1 : 0 });
      },
    },
    /** Only the lock on the ChatGPT sign-in reads a row this way. */
    $queryRaw: () => answer(state.chatGpt ? [state.chatGpt] : []),
    $transaction: (run: (tx: unknown) => unknown) => run(db),
  };
  return { db, state };
}
