const FULL_SCALE = 32_768;

export function toBase64(samples: Int16Array) {
  return Buffer.from(
    samples.buffer,
    samples.byteOffset,
    samples.byteLength,
  ).toString("base64");
}

export function fromBase64(text: string) {
  const bytes = Buffer.from(text, "base64");
  // A copy, because a pooled Buffer may start at an odd address.
  return new Int16Array(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  );
}

export function toFloat(samples: Int16Array) {
  return Float32Array.from(samples, (sample) => sample / FULL_SCALE);
}

export function toInt16(samples: Float32Array) {
  return Int16Array.from(samples, (sample) =>
    Math.max(
      -FULL_SCALE,
      Math.min(FULL_SCALE - 1, Math.round(sample * FULL_SCALE)),
    ),
  );
}

const QUIET = 0.01;
const LEAD_SECONDS = 0.05;
const TAIL_SECONDS = 0.18;

/**
 * Kokoro pads every sentence with a third of a second before and half a second
 * after. Cut, the answer starts sooner and sentences follow at a natural pace.
 */
export function trimSilence(samples: Float32Array, sampleRate: number) {
  const first = samples.findIndex((sample) => Math.abs(sample) > QUIET);
  if (first === -1) return samples.subarray(0, 0);
  const last = samples.findLastIndex((sample) => Math.abs(sample) > QUIET);
  const start = Math.max(0, first - Math.round(LEAD_SECONDS * sampleRate));
  return samples.subarray(start, last + Math.round(TAIL_SECONDS * sampleRate));
}
