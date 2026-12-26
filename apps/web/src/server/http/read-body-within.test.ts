import { describe, expect, it, vi } from "vitest";
import { oversizedBodies, streamOf } from "./oversized-body-test-doubles";
import {
  readFormDataWithin,
  readJsonWithin,
  readTextWithin,
} from "./read-body-within";

const MAX_BYTES = 200_000;

function request(body: BodyInit | null, headers: Record<string, string> = {}) {
  // Node asks for `duplex` with a stream; the DOM types do not know it yet.
  const init = { method: "POST", body, headers, duplex: "half" };
  return new Request("https://app.test/", init);
}

describe("reading a body within a limit", () => {
  it.each(oversizedBodies(MAX_BYTES))(
    "refuses a body above the limit that %s",
    async (_case, oversized) => {
      const { body, headers } = oversized();

      await expect(
        readTextWithin(request(body, headers), MAX_BYTES),
      ).resolves.toEqual({ failure: "too-large", value: null });
    },
  );

  it("accepts a body of exactly the limit", async () => {
    const read = await readTextWithin(request(streamOf(MAX_BYTES)), MAX_BYTES);

    expect(read.failure).toBeNull();
    expect(read.value).toHaveLength(MAX_BYTES);
  });

  it("reads the rest of a refused body, so the client gets its answer", async () => {
    const cancel = vi.fn();
    let pulled = 0;
    const body = new ReadableStream({
      pull(controller) {
        pulled += 1;
        if (pulled > 10) controller.close();
        else controller.enqueue(new Uint8Array(100_000));
      },
      cancel,
    });

    await expect(
      readTextWithin(request(body), MAX_BYTES),
    ).resolves.toMatchObject({ failure: "too-large" });

    await vi.waitFor(() => {
      expect(pulled).toBe(11);
    });
    expect(cancel).not.toHaveBeenCalled();
  });

  it("stops reading a refused body that goes on and on", async () => {
    const cancel = vi.fn();
    const chunk = new Uint8Array(8 * 1024 * 1024);
    const body = new ReadableStream({
      pull(controller) {
        controller.enqueue(chunk);
      },
      cancel,
    });

    await expect(
      readTextWithin(request(body), MAX_BYTES),
    ).resolves.toMatchObject({ failure: "too-large" });

    await vi.waitFor(() => {
      expect(cancel).toHaveBeenCalledOnce();
    });
  });

  it("calls an upload that stops halfway malformed", async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(10));
        controller.error(new Error("The client went away."));
      },
    });

    await expect(readTextWithin(request(body), MAX_BYTES)).resolves.toEqual({
      failure: "malformed",
      value: null,
    });
  });
});

describe("readJsonWithin", () => {
  it("reads JSON split in the middle of a character", async () => {
    const bytes = new TextEncoder().encode('{"comment":"café"}');
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.slice(0, 16));
        controller.enqueue(bytes.slice(16));
        controller.close();
      },
    });

    await expect(readJsonWithin(request(body))).resolves.toEqual({
      failure: null,
      value: { comment: "café" },
    });
  });

  it("goes by its own limit whatever the body calls itself", async () => {
    const text = JSON.stringify("x".repeat(100_000));
    const type = { "content-type": "application/x-www-form-urlencoded" };

    await expect(
      readJsonWithin(request(text, type), MAX_BYTES),
    ).resolves.toMatchObject({ failure: null });
  });

  it.each([
    ["no body", null],
    ["broken JSON", "{"],
  ])("calls %s malformed", async (_case, body) => {
    await expect(readJsonWithin(request(body))).resolves.toEqual({
      failure: "malformed",
      value: null,
    });
  });

  it("has a limit of its own", async () => {
    const text = JSON.stringify("x".repeat(64 * 1024));

    await expect(readJsonWithin(request(text))).resolves.toMatchObject({
      failure: "too-large",
    });
  });
});

describe("readFormDataWithin", () => {
  it("reads the fields and the files of a form", async () => {
    const form = new FormData();
    form.set("data", "{}");
    form.set("file", new File([new Uint8Array(3)], "a.png"));
    const encoded = new Response(form);

    const read = await readFormDataWithin(
      request(encoded.body, {
        "content-type": encoded.headers.get("content-type") ?? "",
      }),
      MAX_BYTES,
    );

    expect(read.value?.get("data")).toBe("{}");
    expect(read.value?.get("file")).toMatchObject({ name: "a.png", size: 3 });
  });

  it.each([
    "application/x-www-form-urlencoded",
    "Application/X-WWW-Form-Urlencoded; charset=UTF-8",
    "text/plain, application/x-www-form-urlencoded",
  ])("holds a form sent as %s to 64 KiB, whatever the limit", async (type) => {
    const headers = { "content-type": type };
    const largest = `a=${"x".repeat(64 * 1024 - 2)}`;

    const accepted = await readFormDataWithin(
      request(largest, headers),
      MAX_BYTES,
    );
    expect(accepted.value?.get("a")).toHaveLength(64 * 1024 - 2);
    await expect(
      readFormDataWithin(request(`${largest}x`, headers), MAX_BYTES),
    ).resolves.toEqual({ failure: "too-large", value: null });
  });

  it("calls a body that is no form malformed", async () => {
    await expect(
      readFormDataWithin(request("not a form"), MAX_BYTES),
    ).resolves.toEqual({ failure: "malformed", value: null });
  });
});
