import { describe, expect, it } from "vitest";
import { describeClaudeStatus } from "./describe-claude-status";

type Connection = Parameters<typeof describeClaudeStatus>[0]["connection"];

const NO_CONNECTION: Connection = {
  apiKey: null,
  claudeSubscription: null,
  canUpdate: true,
  canStore: true,
};

const KEY = { lastFour: "ABCD", savedAt: new Date(), isReadable: true };

function subscription(
  status: { isSignedIn: boolean; plan: string | null } | null,
  limit: "allowed" | "rejected" = "allowed",
): Connection["claudeSubscription"] {
  return {
    isRemoved: false,
    status,
    planUsage: { status: limit, windows: [] },
    planUsageAt: null,
  } as Connection["claudeSubscription"];
}

function describeFor(connection: Partial<Connection>, isCloud = false) {
  return describeClaudeStatus({
    connection: { ...NO_CONNECTION, ...connection },
    isCloud,
  });
}

describe("describeClaudeStatus", () => {
  it("names the API key quietly, before a subscription", () => {
    const line = describeFor({
      apiKey: KEY,
      claudeSubscription: subscription({ isSignedIn: true, plan: "Max" }),
    });

    expect(line).toMatchObject({
      title: "Claude API key",
      description: "Ending in ABCD.",
      needsAction: false,
    });
  });

  it("asks for a key that can no longer be read to be added again", () => {
    expect(
      describeFor({ apiKey: { ...KEY, isReadable: false } }),
    ).toMatchObject({ icon: "warning", action: "Fix", needsAction: true });
    expect(
      describeFor({ apiKey: { ...KEY, isReadable: false }, canUpdate: false }),
    ).toMatchObject({ action: "View", needsAction: true });
  });

  it("shows the subscription and its plan while signed in", () => {
    const line = describeFor({
      claudeSubscription: subscription({ isSignedIn: true, plan: "Max" }),
    });

    expect(line).toMatchObject({
      title: "Claude subscription",
      plan: "Max",
      needsAction: false,
    });
  });

  it("warns when the subscription limit is reached, with nothing to connect", () => {
    const line = describeFor({
      claudeSubscription: subscription(
        { isSignedIn: true, plan: "Max" },
        "rejected",
      ),
    });

    expect(line).toMatchObject({
      title: "Claude subscription limit reached",
      action: "Use an API key",
      needsAction: false,
    });
  });

  it("asks to sign in when Claude Code is signed out or missing", () => {
    expect(
      describeFor({
        claudeSubscription: subscription({ isSignedIn: false, plan: null }),
      }),
    ).toMatchObject({ title: "Claude Code is signed out", needsAction: true });
    expect(
      describeFor({ claudeSubscription: subscription(null) }),
    ).toMatchObject({ title: "Claude Code not found", needsAction: true });
  });

  it("asks for a key, and says so where the voice server may have its own", () => {
    expect(describeFor({}, true)).toMatchObject({
      title: "No Claude API key",
      action: "Add API key",
      needsAction: true,
    });
    expect(describeFor({}, false)).toMatchObject({
      description: "Add one, unless the voice server has its own.",
      needsAction: true,
    });
    expect(describeFor({ canUpdate: false }, true)).toMatchObject({
      description: "An owner or admin can add one.",
      action: "View",
      needsAction: true,
    });
  });

  it("offers a removed subscription again, next to an API key", () => {
    expect(
      describeFor({ claudeSubscription: { isRemoved: true } }),
    ).toMatchObject({
      icon: "noKey",
      title: "No Claude connection",
      description: "Use this computer's Claude subscription or add an API key.",
      action: "Set up",
      needsAction: true,
    });
    expect(
      describeFor({
        claudeSubscription: { isRemoved: true },
        canUpdate: false,
      }),
    ).toMatchObject({
      description: "An owner or admin can set it up.",
      action: "View",
      needsAction: true,
    });
  });
});
