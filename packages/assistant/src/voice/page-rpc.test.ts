import { PAGE_RPC } from "@workspace/voice-protocol";
import { describe, expect, it, vi } from "vitest";

import { createPageRpc } from "./page-rpc.js";
import type { PageHandlers } from "./page-rpc.js";

function setUp(changes: Partial<PageHandlers>) {
  const missing = () => Promise.reject(new Error("not used here"));
  const names = Object.keys(PAGE_RPC).map((name) => [name, missing]);
  const handlers = { ...Object.fromEntries(names), ...changes } as PageHandlers;
  const methods = createPageRpc(handlers);
  return async (method: string, payload: string): Promise<unknown> => {
    const found = methods.find((entry) => entry.method === method);
    if (!found) throw new Error(`No method ${method}.`);
    return JSON.parse(await found.answer({ payload, responseTimeout: 5000 }));
  };
}

describe("createPageRpc", () => {
  it("registers every method of the contract", () => {
    const methods = createPageRpc({} as PageHandlers).map(
      ({ method }) => method,
    );
    expect(methods.sort()).toEqual(
      Object.values(PAGE_RPC)
        .map(({ method }) => method)
        .sort(),
    );
  });

  it("refuses parameters the contract does not allow", async () => {
    const read = vi.fn();
    const call = setUp({ read });
    for (const payload of ["{nope", '{"ref":"the menu"}']) {
      await expect(call(PAGE_RPC.read.method, payload)).resolves.toMatchObject({
        ok: false,
        code: "invalid_params",
      });
    }
    expect(read).not.toHaveBeenCalled();
  });

  it("answers one call at a time", async () => {
    const steps: string[] = [];
    const call = setUp({
      async clearHighlight() {
        steps.push("start");
        await new Promise((resolve) => setTimeout(resolve, 5));
        steps.push("end");
        return {};
      },
    });
    const { method } = PAGE_RPC.clearHighlight;
    await Promise.all([call(method, ""), call(method, "{}")]);
    expect(steps).toEqual(["start", "end", "start", "end"]);
  });
});
