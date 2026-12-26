/**
 * Bodies one byte above a limit, as a client may send them, for the tests of
 * the routes that hold one.
 *
 * Test-only module: nothing under `src/` imports it at runtime.
 */

type OversizedBody = { body: BodyInit; headers: Record<string, string> };

/** For `it.each`: how the body arrives, and what makes it. */
export function oversizedBodies(
  maxBytes: number,
): Array<[string, () => OversizedBody]> {
  const bytes = maxBytes + 1;
  return [
    [
      "declares its length",
      () => ({ body: "{}", headers: { "content-length": String(bytes) } }),
    ],
    ["declares no length", () => ({ body: streamOf(bytes), headers: {} })],
    [
      "declares a false length",
      () => ({ body: streamOf(bytes), headers: { "content-length": "2" } }),
    ],
  ];
}

export function streamOf(bytes: number, chunkBytes = 64 * 1024) {
  let left = bytes;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (!(left > 0)) {
        controller.close();
        return;
      }
      const size = Math.min(left, chunkBytes);
      left -= size;
      controller.enqueue(new Uint8Array(size).fill(0x20));
    },
  });
}
