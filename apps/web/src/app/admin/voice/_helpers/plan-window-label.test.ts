import { describe, expect, it } from "vitest";
import { planWindowLabel } from "./plan-window-label";

describe("planWindowLabel", () => {
  it.each([
    ["five_hour", "5-hour limit"],
    ["seven_day", "Weekly limit"],
    ["monthly_extra", "Monthly extra"],
  ])("names %s", (name, label) => {
    expect(planWindowLabel(name)).toBe(label);
  });
});
