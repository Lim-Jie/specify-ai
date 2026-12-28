import { describe, expect, it } from "vitest";
import { getNextTicketSort } from "./get-next-ticket-sort";

describe("getNextTicketSort", () => {
  it("reverses the column in use", () => {
    const created = { sort: "created", order: "desc" } as const;
    expect(getNextTicketSort(created, "created")).toEqual({
      sort: "created",
      order: "asc",
    });
    expect(
      getNextTicketSort({ sort: "created", order: "asc" }, "created"),
    ).toEqual(created);
  });

  it("starts a date at the latest and a name at A", () => {
    const current = { sort: "created", order: "asc" } as const;
    expect(getNextTicketSort(current, "updated").order).toBe("desc");
    expect(getNextTicketSort(current, "assignee").order).toBe("asc");
  });
});
