import { afterEach, beforeEach, expect, it, vi } from "vitest";

beforeEach(() => vi.resetModules());
afterEach(() => vi.restoreAllMocks());

async function load(type?: string) {
  vi.spyOn(performance, "getEntriesByType").mockReturnValue(
    type ? [{ type } as unknown as PerformanceEntry] : [],
  );
  return import("./page-refresh.js");
}

it("notices a refresh, once", async () => {
  const { takeRefresh } = await load("reload");
  expect([takeRefresh(), takeRefresh()]).toEqual([true, false]);
});

it.each(["navigate", "back_forward", undefined])(
  "takes %s for no refresh",
  async (type) => {
    const { takeRefresh } = await load(type);
    expect(takeRefresh()).toBe(false);
  },
);
