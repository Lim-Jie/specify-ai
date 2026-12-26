import { describe, expect, it } from "vitest";
import { isReachableByGitHub } from "./is-reachable-by-github";

describe("isReachableByGitHub", () => {
  it.each([
    "https://feedback.example.com",
    "http://203.0.113.10:3000",
    "http://[2001:db8::1]:3000",
  ])("takes %s for a public address", (baseUrl) => {
    expect(isReachableByGitHub(baseUrl)).toBe(true);
  });

  it.each([
    "http://localhost:3000",
    "http://specify.localhost:3000",
    "http://127.0.0.1:3000",
    "http://10.1.2.3",
    "http://172.20.0.5",
    "http://192.168.1.20:3000",
    "http://[::1]:3000",
    "http://[fd00::1]",
    "http://app:3000",
    "http://nas.local",
    "https://specify.internal",
  ])("takes %s for a private address", (baseUrl) => {
    expect(isReachableByGitHub(baseUrl)).toBe(false);
  });
});
