import { beforeEach, describe, expect, it, vi } from "vitest";

// Counts per key and gives back, as the table behind `checkRateLimit` does.
const counts = new Map<string, number>();
vi.mock("@workspace/db", () => ({
  prisma: {
    $queryRaw: (_query: TemplateStringsArray, _id: string, key: string) => {
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return Promise.resolve([{ count, lastRequest: BigInt(Date.now()) }]);
    },
    rateLimit: {
      updateMany: ({ where }: { where: { key: string } }) => {
        counts.set(where.key, (counts.get(where.key) ?? 0) - 1);
        return Promise.resolve();
      },
    },
  },
}));

const { claimAccountAttempt } = await import("./claim-account-attempt");

const IP = "203.0.113.9";
const OTHER_IP = "203.0.113.10";
const EMAIL = "client@example.test";

type Attempt = Parameters<typeof claimAccountAttempt>[0];

/** How many of `times` attempts went through. */
async function claim(times: number, attempt: (index: number) => Attempt) {
  let allowed = 0;
  for (let index = 0; index < times; index += 1) {
    if (await claimAccountAttempt(attempt(index))) allowed += 1;
  }
  return allowed;
}

beforeEach(() => {
  counts.clear();
});

describe("claimAccountAttempt", () => {
  it("gives one client 30 attempts a minute", async () => {
    expect(await claim(40, () => ({ ip: IP }))).toBe(30);
    expect(await claim(1, () => ({ ip: OTHER_IP }))).toBe(1);
  });

  it("gives one client ten emails an hour to one address, however it is typed", async () => {
    const allowed = await claim(15, (index) => ({
      ip: IP,
      email: index % 2 === 0 ? EMAIL : EMAIL.toUpperCase(),
    }));

    expect(allowed).toBe(10);
  });

  it("leaves an address emails that one client cannot use up", async () => {
    // More than the address gets from everyone.
    await claim(40, () => ({ ip: IP, email: EMAIL }));

    expect(await claim(1, () => ({ ip: OTHER_IP, email: EMAIL }))).toBe(1);
  });

  it("gives one address 30 emails an hour, from any client", async () => {
    const allowed = await claim(40, (index) => ({
      ip: `203.0.113.${index}`,
      email: EMAIL,
    }));

    expect(allowed).toBe(30);
    expect(
      await claim(1, () => ({ ip: IP, email: "other@example.test" })),
    ).toBe(1);
  });

  it("gives one client 60 emails an hour, to any address", async () => {
    let allowed = 0;
    for (let index = 0; index < 70; index += 1) {
      // A new minute: the double never starts one by itself.
      counts.delete(`v1:account:${IP}`);
      allowed += await claim(1, () => ({
        ip: IP,
        email: `${index}@example.test`,
      }));
    }

    expect(allowed).toBe(60);
  });

  it("stores no address in a key", async () => {
    await claim(1, () => ({ ip: IP, email: EMAIL }));

    expect([...counts.keys()].join()).not.toContain("example.test");
  });
});
