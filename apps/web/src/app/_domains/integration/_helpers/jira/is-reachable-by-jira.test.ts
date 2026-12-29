import { describe, expect, it } from "vitest";
import { isReachableByJira } from "./is-reachable-by-jira";

describe("isReachableByJira", () => {
  it.each([
    ["https://feedback.example.com", true],
    ["http://feedback.example.com", false],
    ["http://localhost:3000", false],
    ["https://localhost:3000", false],
    ["https://192.168.1.4", false],
    ["https://specify.local", false],
    ["", false],
    ["feedback.example.com", false],
  ])("answers for %j: %s", (address, isReachable) => {
    expect(isReachableByJira(address)).toBe(isReachable);
  });
});
