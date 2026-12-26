/**
 * How a route takes a request body into memory: within a limit, counted while
 * the bytes arrive. Lint refuses `request.json()` and its siblings in a route.
 *
 * A route answers `too-large` with a 413 in its own error shape, and
 * `malformed` like any other body it cannot use.
 */

export type BodyRead<T> =
  | { failure: null; value: T }
  | { failure: "too-large" | "malformed"; value: null };

/** Room for a JSON body that carries text a person typed and a few ids. */
export const JSON_BODY_MAX_BYTES = 64 * 1024;

/** Room for the boundaries and headers of a form's parts, beside its files. */
export const FORM_ENVELOPE_MAX_BYTES = 64 * 1024;

/** Room for a form without files, which is all this encoding is for. */
export const URL_ENCODED_FORM_MAX_BYTES = 64 * 1024;
const URL_ENCODED = "application/x-www-form-urlencoded";

// How much more of a refused body is read before its connection is closed.
const DISCARD_MAX_BYTES = 64 * 1024 * 1024;

export function readJsonWithin(
  request: Request,
  maxBytes = JSON_BODY_MAX_BYTES,
): Promise<BodyRead<unknown>> {
  return readWithin(request, maxBytes, (body) => body.json());
}

export function readTextWithin(request: Request, maxBytes: number) {
  return readWithin(request, maxBytes, (body) => body.text());
}

export function readFormDataWithin(request: Request, maxBytes: number) {
  const limit = getFormLimit(request, maxBytes);
  return readWithin(request, limit, (body) => body.formData());
}

/** The body as it came, for a handler that parses it itself. */
export function readBlobWithin(request: Request, maxBytes: number) {
  const limit = getFormLimit(request, maxBytes);
  return readWithin(request, limit, (body) => body.blob());
}

function getFormLimit(request: Request, maxBytes: number) {
  const contentType = request.headers.get("content-type")?.toLowerCase();
  return contentType?.includes(URL_ENCODED)
    ? Math.min(maxBytes, URL_ENCODED_FORM_MAX_BYTES)
    : maxBytes;
}

async function readWithin<T>(
  request: Request,
  maxBytes: number,
  parse: (body: Response) => Promise<T>,
): Promise<BodyRead<T>> {
  const declaredLength = Number(request.headers.get("content-length"));
  if (declaredLength > maxBytes) return { failure: "too-large", value: null };

  try {
    const chunks = await readChunksWithin(request.body, maxBytes);
    if (!chunks) return { failure: "too-large", value: null };

    const contentType = request.headers.get("content-type");
    const body = new Response(new Blob(chunks), {
      headers: contentType ? { "content-type": contentType } : undefined,
    });
    return { failure: null, value: await parse(body) };
  } catch {
    return { failure: "malformed", value: null };
  }
}

/** The bytes of the body, or null as soon as they pass `maxBytes`. */
async function readChunksWithin(
  body: ReadableStream<Uint8Array<ArrayBuffer>> | null,
  maxBytes: number,
) {
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  if (!body) return chunks;

  const reader = body.getReader();
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return chunks;
    received += value.byteLength;
    // The declared length can be absent or false: the bytes read are what count.
    if (received > maxBytes) {
      void discardRest(reader);
      return null;
    }
    chunks.push(value);
  }
}

// Cancelling the stream closes the connection, and leaving it half read stalls
// it: either way a browser still sending may never see the 413. So the rest is
// read, up to more than a client of ours ever sends.
async function discardRest(reader: ReadableStreamDefaultReader<Uint8Array>) {
  try {
    let discarded = 0;
    while (discarded <= DISCARD_MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) return;
      discarded += value.byteLength;
    }
    await reader.cancel();
  } catch {
    // The client went away.
  }
}
