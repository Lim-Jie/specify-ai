import { describe, expect, it } from "vitest";
import { isReachableByTrello } from "./is-reachable-by-trello";

describe("isReachableByTrello", () => {
  it("takes a public https address", () => {
    expect(isReachableByTrello("https://feedback.example.com")).toBe(true);
  });

  it.each([
    "http://feedback.example.com",
    "http://localhost:3000",
    "https://localhost:3000",
    "https://192.168.1.20",
    "https://nas.local",
    "https://app:3000",
  ])("refuses %s", (baseUrl) => {
    expect(isReachableByTrello(baseUrl)).toBe(false);
  });
});
