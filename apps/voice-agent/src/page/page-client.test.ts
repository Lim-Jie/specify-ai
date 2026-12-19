import { PAGE_RPC } from "@workspace/voice-protocol";
import { describe, expect, it, vi } from "vitest";

import { PageClient } from "./page-client.js";

function setUp(answer: () => Promise<string>, isHere = true) {
  const send = vi.fn(answer);
  const page = new PageClient({
    send,
    waitForUser: () => Promise.resolve(isHere),
  });
  return { page, send };
}

describe("PageClient", () => {
  it("gives the page's answer", async () => {
    const { page } = setUp(() =>
      Promise.resolve('{"ok":true,"data":{"scrollY":10,"atBottom":false}}'),
    );
    expect(await page.request(PAGE_RPC.scroll, {})).toEqual({
      ok: true,
      data: { scrollY: 10, atBottom: false },
    });
  });

  it.each([
    ["not JSON", "<html>"],
    ["another shape", '{"ok":true,"data":{}}'],
  ])("turns %s into a failure", async (_, text) => {
    const { page } = setUp(() => Promise.resolve(text));
    const reply = await page.request(PAGE_RPC.scroll, {});
    expect(reply).toMatchObject({ ok: false, code: "failed" });
  });

  it("turns a lost call into a failure", async () => {
    const { page } = setUp(() => Promise.reject(new Error("Timed out")));
    const reply = await page.request(PAGE_RPC.read, {});
    expect(reply).toEqual({ ok: false, code: "failed", message: "Timed out" });
  });

  it("does not send more than LiveKit carries", async () => {
    const { page, send } = setUp(() => Promise.resolve(""));
    const long = "語".repeat(4000);
    const reply = await page.request(PAGE_RPC.draftComment, {
      title: "Bigger button",
      comment: long,
      originalRequest: long,
      requestType: "frontend",
    });
    expect(reply).toMatchObject({ ok: false, code: "invalid_params" });
    expect(send).not.toHaveBeenCalled();
  });

  it("does not call a page that is gone", async () => {
    const { page, send } = setUp(() => Promise.resolve(""), false);
    expect(await page.request(PAGE_RPC.context, {})).toMatchObject({
      ok: false,
    });
    expect(send).not.toHaveBeenCalled();
  });
});
