import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  generateReviewerPin,
  hashReviewerPin,
  readReviewerPin,
} from "./reviewer-pin";

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", "test-auth-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("generateReviewerPin", () => {
  it("makes four characters, none of which is read as another", () => {
    for (let index = 0; index < 200; index += 1) {
      expect(generateReviewerPin().pin).toMatch(/^[A-HJKMNP-Z2-9]{4}$/);
    }
  });

  it("gives a hash to find the PIN by and a cipher to show it from", () => {
    const { pin, hash, encrypted } = generateReviewerPin();

    expect(hashReviewerPin(pin)).toBe(hash);
    expect(encrypted).not.toContain(pin);
    expect(readReviewerPin(encrypted)).toBe(pin);
  });
});

describe("hashReviewerPin", () => {
  it("depends on the auth secret, so a copy of the database gives no PIN away", () => {
    const before = hashReviewerPin("K7M2");

    vi.stubEnv("BETTER_AUTH_SECRET", "another-auth-secret");

    expect(hashReviewerPin("K7M2")).not.toBe(before);
  });
});

describe("readReviewerPin", () => {
  it("reads nothing where there is no PIN", () => {
    expect(readReviewerPin(null)).toBeNull();
  });

  it("reads nothing from a PIN made under another auth secret", () => {
    const { encrypted } = generateReviewerPin();

    vi.stubEnv("BETTER_AUTH_SECRET", "another-auth-secret");

    expect(readReviewerPin(encrypted)).toBeNull();
  });
});
