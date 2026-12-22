import {
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { updateClaudeSubscription } from "./update-claude-subscription";

type Db = NonNullable<Parameters<typeof updateClaudeSubscription>[1]>;

const remove = { organizationId: "org_1", userId: "user_1", isEnabled: false };

function fakeDb(member: { id: string } | null) {
  return {
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    organization: { update: vi.fn().mockResolvedValue({ id: "org_1" }) },
  } as unknown as Db;
}

describe("updateClaudeSubscription", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-22T10:00:00Z") });
    vi.stubEnv("BASE_URL", "http://localhost:3100");
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("refuses a caller who is not an owner or an admin", async () => {
    const db = fakeDb(null);

    await expect(updateClaudeSubscription(remove, db)).rejects.toThrow(
      ForbiddenError,
    );
    expect(db.organization.update).not.toHaveBeenCalled();
  });

  it("refuses on a server, which never runs on a subscription", async () => {
    vi.stubEnv("BASE_URL", "https://specify.example.com");
    const db = fakeDb({ id: "member_1" });

    await expect(updateClaudeSubscription(remove, db)).rejects.toThrow(
      PreconditionFailedError,
    );
    expect(db.organization.update).not.toHaveBeenCalled();
  });

  it("removes the subscription from that Organization only", async () => {
    const db = fakeDb({ id: "member_1" });

    await updateClaudeSubscription(remove, db);

    expect(db.organization.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "org_1" },
        data: { claudeSubscriptionRemovedAt: new Date("2026-12-22T10:00:00Z") },
      }),
    );
  });

  it("restores it", async () => {
    const db = fakeDb({ id: "member_1" });

    await updateClaudeSubscription({ ...remove, isEnabled: true }, db);

    expect(db.organization.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { claudeSubscriptionRemovedAt: null } }),
    );
  });
});
