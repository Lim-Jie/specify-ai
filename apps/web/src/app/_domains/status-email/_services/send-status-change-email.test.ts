import type { Mailer } from "@/lib/mailer/types";
import type { prisma } from "@workspace/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendStatusChangeEmail } from "./send-status-change-email";

const NOW = new Date("2026-12-25T12:00:00.000Z");
const CONFIRMED_AT = new Date("2026-12-20T00:00:00.000Z");

type Change = {
  id: string;
  feedbackId: string;
  previousStatus: string;
  newStatus: string;
  createdAt: Date;
  emailHandledAt: Date | null;
  actorUser: { email: string } | null;
};

type ReviewerRow = {
  id: string;
  projectId: string;
  isActive: boolean;
  isDeveloper: boolean;
  email: string | null;
  emailConfirmedAt: Date | null;
  emailUnsubscribedAt: Date | null;
  project: { name: string; siteUrl: string };
};

function reviewerRow(overrides: Partial<ReviewerRow> = {}): ReviewerRow {
  return {
    id: "reviewer_1",
    projectId: "project_1",
    isActive: true,
    isDeveloper: false,
    email: "client@example.test",
    emailConfirmedAt: CONFIRMED_AT,
    emailUnsubscribedAt: null,
    project: { name: "Acme site", siteUrl: "https://acme.test" },
    ...overrides,
  };
}

function change(
  id: string,
  feedbackId: string,
  previousStatus: string,
  newStatus: string,
  minute = 0,
): Change {
  return {
    id,
    feedbackId,
    previousStatus,
    newStatus,
    createdAt: new Date(NOW.getTime() - (60 - minute) * 60_000),
    emailHandledAt: null,
    actorUser: { email: "team@agency.test" },
  };
}

const feedbackRows = [
  {
    id: "feedback_1",
    status: "approved",
    comment: "Make the logo bigger",
    pageUrl: "https://acme.test/pricing",
    recordingDurationMs: null,
    transcript: null,
  },
  {
    id: "feedback_2",
    status: "resolved",
    comment: "Fix the footer",
    pageUrl: "https://evil.test/phish",
    recordingDurationMs: null,
    transcript: null,
  },
];

// A database over a list of Status changes, claimed the way the guarded
// update claims them.
function fakeDb(
  changes: Change[],
  reviewer: ReviewerRow | null = reviewerRow(),
) {
  const db = {
    feedbackStatusChange: {
      findMany: vi.fn(async () =>
        changes
          .filter((row) => row.emailHandledAt === null)
          .map(({ id }) => ({ id })),
      ),
      updateManyAndReturn: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: { in: string[] } };
          data: { emailHandledAt: Date };
        }) => {
          const claimed = changes.filter(
            (row) =>
              where.id.in.includes(row.id) && row.emailHandledAt === null,
          );
          for (const row of claimed) row.emailHandledAt = data.emailHandledAt;
          return claimed;
        },
      ),
      updateMany: vi.fn(
        async ({ where }: { where: { id: { in: string[] } } }) => {
          for (const row of changes) {
            if (where.id.in.includes(row.id)) row.emailHandledAt = null;
          }
          return { count: where.id.in.length };
        },
      ),
    },
    reviewer: { findUnique: vi.fn(async () => reviewer) },
    feedback: {
      findMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) =>
        feedbackRows.filter((row) => where.id.in.includes(row.id)),
      ),
    },
  };
  return { db, client: db as unknown as typeof prisma };
}

function fakeMailer() {
  const send = vi.fn(async () => ({ success: true, message: "sent" }));
  return { send, mail: { emails: { send } } as Mailer };
}

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", "test-secret");
  vi.stubEnv("BASE_URL", "https://app.specify.test");
});
afterEach(() => vi.unstubAllEnvs());

describe("sendStatusChangeEmail", () => {
  it("sends one email with each item's latest Status and an unsubscribe header", async () => {
    const changes = [
      change("c1", "feedback_1", "new", "approved", 1),
      change("c2", "feedback_2", "in_progress", "resolved", 2),
    ];
    const { client } = fakeDb(changes);
    const { send, mail } = fakeMailer();

    await expect(
      sendStatusChangeEmail({ reviewerId: "reviewer_1" }, client, mail, NOW),
    ).resolves.toEqual({ sent: true, items: 2 });

    expect(send).toHaveBeenCalledTimes(1);
    const [message] = send.mock.calls[0] as unknown as [
      {
        to: string;
        subject: string;
        body: string;
        headers: Record<string, string>;
      },
    ];
    expect(message.to).toBe("client@example.test");
    expect(message.subject).toBe("Update on your feedback for Acme site");
    expect(message.body).toContain("Make the logo bigger");
    expect(message.body).toContain("Approved");
    expect(message.body).toContain("https://acme.test/pricing");
    // A page on another domain is never linked.
    expect(message.body).not.toContain("evil.test");
    expect(message.headers["List-Unsubscribe"]).toMatch(
      /^<https:\/\/app\.specify\.test\/api\/email\/unsubscribe\?token=/,
    );
    expect(message.headers["List-Unsubscribe-Post"]).toBe(
      "List-Unsubscribe=One-Click",
    );
    expect(changes.every((row) => row.emailHandledAt)).toBe(true);
  });

  it("never sends a change twice", async () => {
    const changes = [change("c1", "feedback_1", "new", "approved", 1)];
    const { client } = fakeDb(changes);
    const { send, mail } = fakeMailer();

    await sendStatusChangeEmail(
      { reviewerId: "reviewer_1" },
      client,
      mail,
      NOW,
    );
    await expect(
      sendStatusChangeEmail({ reviewerId: "reviewer_1" }, client, mail, NOW),
    ).resolves.toEqual({ sent: false, reason: "nothing_pending" });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["reviewer_revoked", { isActive: false }],
    ["developer", { isDeveloper: true }],
    ["no_email", { email: null }],
    ["email_unconfirmed", { emailConfirmedAt: null }],
    ["unsubscribed", { emailUnsubscribedAt: NOW }],
  ] as const)(
    "sends nothing when the Reviewer may not be emailed: %s",
    async (reason, overrides) => {
      const changes = [change("c1", "feedback_1", "new", "approved", 1)];
      const { client } = fakeDb(changes, reviewerRow(overrides));
      const { send, mail } = fakeMailer();

      await expect(
        sendStatusChangeEmail({ reviewerId: "reviewer_1" }, client, mail, NOW),
      ).resolves.toEqual({ sent: false, reason });
      expect(send).not.toHaveBeenCalled();
      // Claimed and dropped: confirming later does not send old news.
      expect(changes[0]?.emailHandledAt).toEqual(NOW);
    },
  );

  it("sends nothing for a change made before the address was confirmed", async () => {
    const changes = [change("c1", "feedback_1", "new", "approved", 1)];
    const { client } = fakeDb(
      changes,
      reviewerRow({ emailConfirmedAt: new Date(NOW.getTime() - 60_000) }),
    );
    const { send, mail } = fakeMailer();

    await expect(
      sendStatusChangeEmail({ reviewerId: "reviewer_1" }, client, mail, NOW),
    ).resolves.toEqual({ sent: false, reason: "no_news" });
    expect(send).not.toHaveBeenCalled();
  });

  it("scopes the Feedback to the Reviewer and to their Project", async () => {
    const changes = [change("c1", "feedback_1", "new", "approved", 1)];
    const { db, client } = fakeDb(changes);
    const { mail } = fakeMailer();

    await sendStatusChangeEmail(
      { reviewerId: "reviewer_1" },
      client,
      mail,
      NOW,
    );

    expect(db.feedback.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          reviewerId: "reviewer_1",
          projectId: "project_1",
        }),
      }),
    );
    expect(db.feedbackStatusChange.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          feedback: { reviewerId: "reviewer_1" },
        }),
      }),
    );
  });

  it("keeps the claim when the send fails, and passes on no provider message", async () => {
    const changes = [change("c1", "feedback_1", "new", "approved", 1)];
    const { client } = fakeDb(changes);
    const mail = {
      emails: {
        send: vi.fn(async () =>
          Promise.reject(new Error("rejected client@example.test")),
        ),
      },
    } as unknown as Mailer;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      sendStatusChangeEmail({ reviewerId: "reviewer_1" }, client, mail, NOW),
    ).resolves.toEqual({ sent: false, reason: "send_failed" });
    // A second email is worse than a missed one: the change stays claimed.
    expect(changes[0]?.emailHandledAt).toEqual(NOW);
    expect(JSON.stringify(log.mock.calls)).not.toContain("example.test");
    log.mockRestore();
  });
});
