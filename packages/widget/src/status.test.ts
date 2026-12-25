import {
  DEFAULT_LABELS,
  FEEDBACK_STATUSES,
  STATUS_COLORS,
} from "@workspace/widget-core";
import { describe, expect, it } from "vitest";

import { resolveLabels } from "./labels.js";
import { isFinal, statusColor, statusLabel } from "./status.js";

describe("statusLabel", () => {
  it("names every status", () => {
    expect(
      FEEDBACK_STATUSES.map((status) => statusLabel(status, DEFAULT_LABELS)),
    ).toEqual([
      "New",
      "Approved",
      "Partially approved",
      "Rejected",
      "In progress",
      "Resolved",
      "Archived",
    ]);
  });

  it("uses the words the host gives", () => {
    const labels = resolveLabels({ statusRejected: "Refusé" });

    expect(statusLabel("rejected", labels)).toBe("Refusé");
    expect(statusLabel("approved", labels)).toBe("Approved");
  });

  it("says nothing for a status a newer server sends", () => {
    expect(statusLabel("on_hold", DEFAULT_LABELS)).toBe("");
  });
});

describe("statusColor", () => {
  it("gives each status a colour of its own", () => {
    expect(new Set(FEEDBACK_STATUSES.map(statusColor)).size).toBe(
      FEEDBACK_STATUSES.length,
    );
  });

  it("shows a status a newer server sends in the colour of New", () => {
    expect(statusColor("on_hold")).toBe(STATUS_COLORS.new);
  });
});

describe("isFinal", () => {
  it("counts Rejected, Resolved and Archived as final, and an approval as open", () => {
    expect(FEEDBACK_STATUSES.filter(isFinal)).toEqual([
      "rejected",
      "resolved",
      "closed",
    ]);
  });

  it("keeps a status a newer server sends open", () => {
    expect(isFinal("on_hold")).toBe(false);
  });
});
