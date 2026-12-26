import { describe, expect, it } from "vitest";
import {
  describeStatusChange,
  getTimelineActorName,
  getTimelineActorSide,
} from "./describe-timeline-entry";

describe("getTimelineActorName", () => {
  it("names a Member, a Reviewer, the agent and a Tracker", () => {
    expect(getTimelineActorName({ kind: "member", name: "Dana" })).toBe("Dana");
    expect(getTimelineActorName({ kind: "reviewer", name: "Ann" })).toBe("Ann");
    expect(getTimelineActorName({ kind: "agent" })).toBe("The agent");
    expect(getTimelineActorName({ kind: "tracker", tracker: "Jira" })).toBe(
      "Jira",
    );
  });

  it("says who it was once the account is gone", () => {
    expect(getTimelineActorName({ kind: "member", name: null })).toBe(
      "Former member",
    );
    expect(getTimelineActorName({ kind: "reviewer", name: null })).toBe(
      "Former reviewer",
    );
  });
});

describe("getTimelineActorSide", () => {
  it("puts a Reviewer on the client side and everyone else on the team", () => {
    expect(getTimelineActorSide({ kind: "reviewer", name: "Ann" })).toBe(
      "Client",
    );
    expect(getTimelineActorSide({ kind: "member", name: "Dana" })).toBe("Team");
  });
});

describe("describeStatusChange", () => {
  it("uses the dashboard labels, Archived for closed", () => {
    expect(describeStatusChange("new", "approved")).toBe(
      "changed the status from New to Approved.",
    );
    expect(describeStatusChange("resolved", "closed")).toBe(
      "changed the status from Resolved to Archived.",
    );
  });
});
