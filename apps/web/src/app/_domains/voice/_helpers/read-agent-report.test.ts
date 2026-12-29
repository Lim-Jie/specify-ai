import { describe, expect, it } from "vitest";
import { readAgentReport } from "./read-agent-report";

describe("readAgentReport", () => {
  it("keeps the models that an older agent reported, which said no more", () => {
    const older = {
      subscription: [{ id: "claude-opus-5-5", name: "Opus 5.5" }],
      server: [],
    };
    expect(readAgentReport(older)).toEqual(older);
  });

  it("has nothing before the first report, or from one it cannot read", () => {
    expect(readAgentReport(null)).toBeNull();
    expect(readAgentReport({ server: "claude-opus-5-5" })).toBeNull();
  });
});
