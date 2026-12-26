/**
 * The one way a route reads a request body: within a limit, counted while the
 * bytes arrive. `request.json()` and its siblings have none, and lint refuses
 * them in a route.
 *
 * A route answers `too-large` with a 413 in its own error shape, and treats
 * `malformed` as it always has.
 */

export type BodyRead<T> =
  | { failure: null; value: T }
  | { failure: "too-large" | "malformed"; value: null };

/** Room for a JSON body that carries text a person typed and a few ids. */
export const JSON_BODY_MAX_BYTES = 64 * 1024;

/** Room for the boundaries and headers of a form's parts, beside its files. */
export const FORM_ENVELOPE_MAX_BYTES = 64 * 1024;

/** A form in this encoding carries typed text and never a file. */
const URL_ENCODED = "application/x-www-form-urlencoded";
const URL_ENCODED_MAX_BYTES = 64 * 1024;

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
  return readWithin(request, maxBytes, (body) => body.formData());
}

export function readBlobWithin(request: Request, maxBytes: number) {
  return readWithin(request, maxBytes, (body) => body.blob());
}

async function readWithin<T>(
  request: Request,
  maxBytes: number,
  parse: (body: Response) => Promise<T>,
): Promise<BodyRead<T>> {
  const contentType = request.headers.get("content-type");
  const limit = contentType?.toLowerCase().includes(URL_ENCODED)
    ? Math.min(maxBytes, URL_ENCODED_MAX_BYTES)
    : maxBytes;

  const declaredLength = Number(request.headers.get("content-length"));
  if (declaredLength > limit) return { failure: "too-large", value: null };

  try {
    const chunks = await readChunksWithin(request.body, limit);
    if (!chunks) return { failure: "too-large", value: null };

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
// it: either way a browser still sending may never see the 413.
async function discardRest(reader: ReadableStreamDefaultReader<Uint8Array>) {
  try {
    while (!(await reader.read()).done);
  } catch {
    // The client went away.
  }
}
