import type { prisma } from "@workspace/db";
import { afterEach, describe, expect, it, vi } from "vitest";
import { promoteFirstVerifiedUser } from "./promote-first-verified-user";

vi.mock("@workspace/db", () => ({ prisma: {} }));

type FakeUser = { id: string; emailVerified: boolean; role: string };

// Transactions overlap, as they do in Postgres, until one takes the lock: the
// next to ask for it waits for the first to end.
function fakeDb(users: FakeUser[]) {
  let lock = Promise.resolve();
  const runTransaction = async (run: (tx: unknown) => Promise<void>) => {
    let release = () => {};
    try {
      await run({
        $executeRaw: async () => {
          const held = lock;
          lock = new Promise((resolve) => (release = resolve));
          await held;
        },
        user: {
          findFirst: async () =>
            users.find((user) => user.emailVerified) ?? null,
          updateMany: async ({
            where,
            data,
          }: {
            where: { role: string };
            data: Partial<FakeUser>;
          }) => {
            for (const user of users) {
              if (user.role === where.role) Object.assign(user, data);
            }
          },
          update: async ({
            where,
            data,
          }: {
            where: { id: string };
            data: Partial<FakeUser>;
          }) => {
            const user = users.find(({ id }) => id === where.id);
            if (user) Object.assign(user, data);
          },
        },
      });
    } finally {
      release();
    }
  };
  return { $transaction: runTransaction } as unknown as typeof prisma;
}

const signedUp = (id: string, role = "user"): FakeUser => ({
  id,
  emailVerified: false,
  role,
});

describe("promoteFirstVerifiedUser", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("makes the first to verify the admin, whoever signed up before", async () => {
    const users = [signedUp("mistyped", "admin"), signedUp("owner")];

    await promoteFirstVerifiedUser("owner", fakeDb(users));

    expect(users).toEqual([
      { id: "mistyped", emailVerified: false, role: "user" },
      { id: "owner", emailVerified: true, role: "admin" },
    ]);
  });

  it("makes one admin of two who verify at the same moment", async () => {
    const users = [signedUp("ada"), signedUp("grace")];
    const db = fakeDb(users);

    await Promise.all([
      promoteFirstVerifiedUser("ada", db),
      promoteFirstVerifiedUser("grace", db),
    ]);

    expect(users.map(({ role }) => role)).toEqual(["admin", "user"]);
  });

  it.each(["admin", "user"])(
    "changes nothing once a User with the role %s is verified",
    async (role) => {
      const users = [
        { id: "earlier", emailVerified: true, role },
        signedUp("later"),
      ];

      await promoteFirstVerifiedUser("later", fakeDb(users));

      expect(users).toEqual([
        { id: "earlier", emailVerified: true, role },
        signedUp("later"),
      ]);
    },
  );

  it("never does so on the cloud instance", async () => {
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");
    const users = [signedUp("ada")];

    await promoteFirstVerifiedUser("ada", fakeDb(users));

    expect(users).toEqual([signedUp("ada")]);
  });
});
