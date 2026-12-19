import { describe, expect, it } from "vitest";

import { fromBase64, toBase64, toFloat, toInt16, trimSilence } from "./pcm.js";

describe("samples", () => {
  it("survive the trip between processes", () => {
    const samples = new Int16Array([0, 1, -1, 32_767, -32_768]);
    expect(fromBase64(toBase64(samples))).toEqual(samples);
    expect(toInt16(toFloat(samples))).toEqual(samples);
  });

  it("are clipped instead of wrapping round", () => {
    expect(toInt16(new Float32Array([1.5, -1.5]))).toEqual(
      new Int16Array([32_767, -32_768]),
    );
  });
});

describe("trimSilence", () => {
  it("leaves a short pause around the speech", () => {
    const samples = new Float32Array(3000);
    samples.fill(0.5, 1000, 2000);
    // 50 ms before and 180 ms after, at 1000 samples a second.
    expect(trimSilence(samples, 1000)).toHaveLength(50 + 1000 + 179);
  });

  it("keeps speech that starts at once", () => {
    const samples = new Float32Array(100).fill(0.5);
    expect(trimSilence(samples, 1000)).toHaveLength(100);
  });

  it("gives nothing for silence", () => {
    expect(trimSilence(new Float32Array(100), 1000)).toHaveLength(0);
  });
});
