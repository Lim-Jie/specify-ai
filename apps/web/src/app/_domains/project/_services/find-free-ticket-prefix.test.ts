import { describe, expect, it, vi } from "vitest";
import { findFreeTicketPrefix } from "./find-free-ticket-prefix";

type FakeDb = NonNullable<Parameters<typeof findFreeTicketPrefix>[1]>;

function fakeDb(prefixes: string[]) {
  return {
    project: {
      findMany: vi.fn(() =>
        Promise.resolve(prefixes.map((ticketPrefix) => ({ ticketPrefix }))),
      ),
    },
  } as unknown as FakeDb;
}

describe("findFreeTicketPrefix", () => {
  it("takes the derived prefix when the Organization has none like it", async () => {
    const db = fakeDb([]);

    await expect(
      findFreeTicketPrefix(
        { organizationId: "org_1", projectName: "Acme Web" },
        db,
      ),
    ).resolves.toBe("ACM");
    expect(db.project.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: "org_1", ticketPrefix: { startsWith: "ACM" } },
      }),
    );
  });

  it("adds a letter when another Project holds the derived prefix", async () => {
    await expect(
      findFreeTicketPrefix(
        { organizationId: "org_1", projectName: "Acme iOS" },
        fakeDb(["ACM", "ACMA"]),
      ),
    ).resolves.toBe("ACMB");
  });
});
