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

  // An assistant from before it hid them itself.
  it("hides the secrets of the pages an older assistant tells of", async () => {
    const page = "https://client.test/invite?token=invite-secret-1";
    const { page: client, send } = setUp(() =>
      Promise.resolve(
        JSON.stringify({
          ok: true,
          data: {
            mode: "own_view",
            userUrl: page,
            userTitle: "Join with invite-secret-1",
            aiUrl: "https://client.test/reset#/new?code=reset-Secret-2",
            aiTitle: "Reset",
            samePage: false,
            viewportWidth: 1280,
            viewportHeight: 800,
          },
        }),
      ),
    );

    expect(await client.request(PAGE_RPC.context, {})).toMatchObject({
      ok: true,
      data: {
        userUrl: "https://client.test/invite?token=%5Bredacted%5D",
        userTitle: "Join with [redacted]",
        aiUrl: "https://client.test/reset#/new?code=%5Bredacted%5D",
      },
    });

    // What a later answer repeats of a page it does not name.
    send.mockResolvedValue(
      JSON.stringify({
        ok: true,
        data: {
          description:
            '<input value="reset-Secret-2"><a href="/other?token=abc">',
          truncated: false,
        },
      }),
    );
    expect(await client.request(PAGE_RPC.inspect, { ref: "e1" })).toEqual({
      ok: true,
      data: {
        description:
          '<input value="[redacted]"><a href="/other?token=%5Bredacted%5D">',
        truncated: false,
      },
    });
  });

  it("hides the secret of a page that could not be read", async () => {
    const { page } = setUp(() =>
      Promise.resolve(
        JSON.stringify({
          ok: false,
          code: "failed",
          message: "https://client.test/invite?token=abc did not load",
        }),
      ),
    );

    expect(await page.request(PAGE_RPC.goToUser, {})).toEqual({
      ok: false,
      code: "failed",
      message: "https://client.test/invite?token=%5Bredacted%5D did not load",
    });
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
