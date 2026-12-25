import type { prisma } from "@workspace/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStatusEmailToken } from "../_helpers/status-email-token";
import { confirmReviewerEmail } from "./confirm-reviewer-email";
import { unsubscribeReviewerEmail } from "./unsubscribe-reviewer-email";

type Row = {
  email: string | null;
  isActive: boolean;
  emailConfirmedAt: Date | null;
  emailUnsubscribedAt: Date | null;
};

function fakeDb(row: Row | null) {
  const updateMany = vi.fn(
    async ({
      where,
      data,
    }: {
      where: { email: string };
      data: Partial<Row>;
    }) => {
      if (!row || row.email !== where.email) return { count: 0 };
      Object.assign(row, data);
      return { count: 1 };
    },
  );
  const db = { reviewer: { findUnique: vi.fn(async () => row), updateMany } };
  return { updateMany, client: db as unknown as typeof prisma };
}

function row(overrides: Partial<Row> = {}): Row {
  return {
    email: "client@example.test",
    isActive: true,
    emailConfirmedAt: null,
    emailUnsubscribedAt: null,
    ...overrides,
  };
}

function token(
  purpose: "confirm" | "unsubscribe",
  email = "client@example.test",
) {
  return createStatusEmailToken({ purpose, reviewerId: "reviewer_1", email });
}

beforeEach(() => vi.stubEnv("BETTER_AUTH_SECRET", "test-secret"));
afterEach(() => vi.unstubAllEnvs());

describe("confirmReviewerEmail", () => {
  it("confirms the address the link names, and starts the emails again", async () => {
    const stored = row({ emailUnsubscribedAt: new Date() });
    const { client } = fakeDb(stored);

    await expect(
      confirmReviewerEmail({ token: token("confirm") }, client),
    ).resolves.toEqual({ confirmed: true });
    expect(stored.emailConfirmedAt).toBeInstanceOf(Date);
    expect(stored.emailUnsubscribedAt).toBeNull();
  });

  it("changes nothing on a second click", async () => {
    const confirmedAt = new Date("2026-12-01T00:00:00.000Z");
    const { updateMany, client } = fakeDb(
      row({ emailConfirmedAt: confirmedAt }),
    );

    await expect(
      confirmReviewerEmail({ token: token("confirm") }, client),
    ).resolves.toEqual({ confirmed: true });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("confirms nothing once the address changed", async () => {
    const stored = row({ email: "someone-else@example.test" });
    const { updateMany, client } = fakeDb(stored);

    await expect(
      confirmReviewerEmail({ token: token("confirm") }, client),
    ).resolves.toEqual({ confirmed: false });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("confirms nothing for a revoked Reviewer, or with an unsubscribe token", async () => {
    const { client } = fakeDb(row({ isActive: false }));
    await expect(
      confirmReviewerEmail({ token: token("confirm") }, client),
    ).resolves.toEqual({ confirmed: false });

    const { client: active } = fakeDb(row());
    await expect(
      confirmReviewerEmail({ token: token("unsubscribe") }, active),
    ).resolves.toEqual({ confirmed: false });
  });
});

describe("unsubscribeReviewerEmail", () => {
  it("stops the emails, and saying it twice changes nothing", async () => {
    const stored = row({ emailConfirmedAt: new Date() });
    const { updateMany, client } = fakeDb(stored);

    await expect(
      unsubscribeReviewerEmail({ token: token("unsubscribe") }, client),
    ).resolves.toEqual({ unsubscribed: true });
    const first = stored.emailUnsubscribedAt;
    expect(first).toBeInstanceOf(Date);

    await expect(
      unsubscribeReviewerEmail({ token: token("unsubscribe") }, client),
    ).resolves.toEqual({ unsubscribed: true });
    expect(stored.emailUnsubscribedAt).toBe(first);
    expect(updateMany).toHaveBeenCalledTimes(1);
  });

  it("refuses a confirmation token and a token for another address", async () => {
    const { client } = fakeDb(row());

    await expect(
      unsubscribeReviewerEmail({ token: token("confirm") }, client),
    ).resolves.toEqual({ unsubscribed: false });
    await expect(
      unsubscribeReviewerEmail(
        { token: token("unsubscribe", "other@example.test") },
        client,
      ),
    ).resolves.toEqual({ unsubscribed: false });
  });
});
