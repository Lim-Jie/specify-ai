import { describe, expect, it } from "vitest";
import {
  describeTimelineEvent,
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

describe("describeTimelineEvent", () => {
  it("uses the dashboard labels of a Status, Archived for closed", () => {
    expect(
      describeTimelineEvent({
        kind: "status",
        previousStatus: "new",
        newStatus: "approved",
      }),
    ).toBe("changed the status from New to Approved.");
    expect(
      describeTimelineEvent({
        kind: "status",
        previousStatus: "resolved",
        newStatus: "closed",
      }),
    ).toBe("changed the status from Resolved to Archived.");
  });

  it("says that somebody left or edited the Feedback", () => {
    expect(describeTimelineEvent({ kind: "created" })).toBe(
      "left this feedback.",
    );
    expect(describeTimelineEvent({ kind: "edited" })).toBe("edited this item.");
  });
});
