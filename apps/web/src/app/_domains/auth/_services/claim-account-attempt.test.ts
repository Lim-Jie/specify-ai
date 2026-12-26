import { beforeEach, describe, expect, it, vi } from "vitest";

// Counts per key, as the upsert behind `checkRateLimit` does.
const counts = new Map<string, number>();
vi.mock("@workspace/db", () => ({
  prisma: {
    $queryRaw: (_query: TemplateStringsArray, _id: string, key: string) => {
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return Promise.resolve([{ count, lastRequest: BigInt(Date.now()) }]);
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

  it("counts the clients no proxy names together", async () => {
    expect(await claim(40, () => ({ ip: null }))).toBe(30);
  });

  it("gives one address five emails an hour, from any client and however it is typed", async () => {
    const allowed = await claim(8, (index) => ({
      ip: `203.0.113.${index}`,
      email: index % 2 === 0 ? EMAIL : ` ${EMAIL.toUpperCase()}`,
    }));

    expect(allowed).toBe(5);
    expect(
      await claim(1, () => ({ ip: IP, email: "other@example.test" })),
    ).toBe(1);
  });

  it("gives one client 60 emails an hour, and leaves the address its own", async () => {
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

    const refused = "65@example.test";
    expect(await claim(6, () => ({ ip: OTHER_IP, email: refused }))).toBe(5);
  });

  it("stores no address in a key", async () => {
    await claim(1, () => ({ ip: IP, email: EMAIL }));

    expect([...counts.keys()].join()).not.toContain("example.test");
  });
});
