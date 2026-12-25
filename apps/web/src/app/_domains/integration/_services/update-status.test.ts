import { describe, expect, it } from "vitest";
import { inMemoryStatusConvergence } from "./_in-memory-status-convergence";
import { updateStatus } from "./update-status";

describe("updateStatus", () => {
  it("writes the Status and announces each Feedback changed by a User", async () => {
    const convergence = inMemoryStatusConvergence({ a: "new", b: "resolved" });

    await expect(
      updateStatus(
        {
          feedbackIds: ["a", "b"],
          status: "in_progress",
          actor: "user",
          actingUserId: "user_1",
        },
        convergence,
      ),
    ).resolves.toEqual(["a", "b"]);

    expect(Object.fromEntries(convergence.statuses)).toEqual({
      a: "in_progress",
      b: "in_progress",
    });
    expect(convergence.events).toEqual([
      {
        feedbackId: "a",
        newStatus: "in_progress",
        previousStatus: "new",
        actor: "user",
        statusChangeId: expect.any(String),
      },
      {
        feedbackId: "b",
        newStatus: "in_progress",
        previousStatus: "resolved",
        actor: "user",
        statusChangeId: expect.any(String),
      },
    ]);
  });

  it("carries each Feedback's own previous Status in a bulk change", async () => {
    const convergence = inMemoryStatusConvergence({
      a: "new",
      b: "in_progress",
      c: "closed",
    });

    await updateStatus(
      {
        feedbackIds: ["a", "b", "c"],
        status: "resolved",
        actor: "user",
        actingUserId: "user_1",
      },
      convergence,
    );

    expect(
      convergence.events.map(({ feedbackId, previousStatus }) => ({
        feedbackId,
        previousStatus,
      })),
    ).toEqual([
      { feedbackId: "a", previousStatus: "new" },
      { feedbackId: "b", previousStatus: "in_progress" },
      { feedbackId: "c", previousStatus: "closed" },
    ]);
  });

  it("still announces a User re-setting the Status a Feedback already has", async () => {
    const convergence = inMemoryStatusConvergence({ a: "resolved" });

    await expect(
      updateStatus(
        {
          feedbackIds: ["a"],
          status: "resolved",
          actor: "user",
          actingUserId: "user_1",
        },
        convergence,
      ),
    ).resolves.toEqual(["a"]);

    expect(convergence.events).toEqual([
      {
        feedbackId: "a",
        newStatus: "resolved",
        previousStatus: "resolved",
        actor: "user",
      },
    ]);
  });

  it("writes nothing and announces nothing when the Agent sets the Status a Feedback already has", async () => {
    const convergence = inMemoryStatusConvergence({ a: "resolved", b: "new" });

    await expect(
      updateStatus(
        { feedbackIds: ["a", "b"], status: "resolved", actor: "agent" },
        convergence,
      ),
    ).resolves.toEqual(["b"]);

    expect(convergence.events).toEqual([
      {
        feedbackId: "b",
        newStatus: "resolved",
        previousStatus: "new",
        actor: "agent",
        statusChangeId: expect.any(String),
      },
    ]);
  });

  it("names the Tracker as origin of a change it drove", async () => {
    const convergence = inMemoryStatusConvergence({ a: "new", b: "resolved" });

    await updateStatus(
      { feedbackIds: ["a", "b"], status: "resolved", actor: "jira" },
      convergence,
    );

    expect(convergence.statuses.get("a")).toBe("resolved");
    expect(convergence.events).toEqual([
      {
        feedbackId: "a",
        newStatus: "resolved",
        previousStatus: "new",
        origin: "jira",
        actor: "tracker",
        statusChangeId: expect.any(String),
      },
    ]);
  });

  it("records the driving Tracker's Issue link with the Status it wrote", async () => {
    const convergence = inMemoryStatusConvergence({ a: "new" });
    const issueLink = {
      tracker: "github",
      id: "link_a",
      data: { issueState: "closed", mirroredStatus: "resolved" },
    } as const;

    await updateStatus(
      { feedbackIds: ["a"], status: "resolved", actor: "github", issueLink },
      convergence,
    );

    expect(convergence.statuses.get("a")).toBe("resolved");
    expect(convergence.issueLinks).toEqual([issueLink]);
  });

  it("still records the Issue link when a Tracker sets the Status a Feedback already has", async () => {
    const convergence = inMemoryStatusConvergence({ a: "resolved" });
    const issueLink = {
      tracker: "github",
      id: "link_a",
      data: { issueState: "closed", mirroredStatus: "resolved" },
    } as const;

    await expect(
      updateStatus(
        { feedbackIds: ["a"], status: "resolved", actor: "github", issueLink },
        convergence,
      ),
    ).resolves.toEqual([]);

    expect(convergence.issueLinks).toEqual([issueLink]);
    expect(convergence.events).toEqual([]);
  });

  it("leaves a Feedback no longer in the guarded Status untouched", async () => {
    const convergence = inMemoryStatusConvergence({
      archived: "closed",
      movedOn: "in_progress",
    });

    await expect(
      updateStatus(
        {
          feedbackIds: ["archived", "movedOn"],
          status: "new",
          onlyFrom: "closed",
          actor: "user",
          actingUserId: "user_1",
        },
        convergence,
      ),
    ).resolves.toEqual(["archived"]);

    expect(Object.fromEntries(convergence.statuses)).toEqual({
      archived: "new",
      movedOn: "in_progress",
    });
    expect(convergence.events).toEqual([
      {
        feedbackId: "archived",
        newStatus: "new",
        previousStatus: "closed",
        actor: "user",
        statusChangeId: expect.any(String),
      },
    ]);
  });

  it("announces nothing when no Feedback is written", async () => {
    const convergence = inMemoryStatusConvergence();

    await expect(
      updateStatus(
        {
          feedbackIds: ["missing"],
          status: "new",
          actor: "user",
          actingUserId: "user_1",
        },
        convergence,
      ),
    ).resolves.toEqual([]);
    expect(convergence.events).toEqual([]);
  });

  it("records each real change with its Statuses, its actor and the acting account", async () => {
    const convergence = inMemoryStatusConvergence({ a: "new", b: "resolved" });

    await updateStatus(
      {
        feedbackIds: ["a", "b"],
        status: "resolved",
        actor: "user",
        actingUserId: "user_1",
      },
      convergence,
    );

    expect(convergence.statusChanges).toEqual([
      {
        id: "change_1",
        feedbackId: "a",
        previousStatus: "new",
        newStatus: "resolved",
        actorKind: "user",
        actorUserId: "user_1",
      },
    ]);
    // The row's id travels in the event, the acting account never does.
    expect(convergence.events).toEqual([
      expect.objectContaining({ feedbackId: "a", statusChangeId: "change_1" }),
      expect.not.objectContaining({ statusChangeId: expect.anything() }),
    ]);
    expect(JSON.stringify(convergence.events)).not.toContain("user_1");
  });

  it("records a Tracker's change under its name, with no account", async () => {
    const convergence = inMemoryStatusConvergence({ a: "in_progress" });

    await updateStatus(
      { feedbackIds: ["a"], status: "resolved", actor: "linear" },
      convergence,
    );

    expect(convergence.statusChanges).toEqual([
      {
        id: "change_1",
        feedbackId: "a",
        previousStatus: "in_progress",
        newStatus: "resolved",
        actorKind: "tracker",
        origin: "linear",
      },
    ]);
  });

  it("records nothing when nothing is written", async () => {
    const convergence = inMemoryStatusConvergence({ a: "resolved" });

    await updateStatus(
      { feedbackIds: ["a"], status: "resolved", actor: "agent" },
      convergence,
    );

    expect(convergence.statusChanges).toEqual([]);
  });
});
