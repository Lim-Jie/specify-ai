import { BadRequestError, ConflictError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { upsertFeedbackLink } from "./upsert-feedback-link";

type FakeDb = NonNullable<Parameters<typeof upsertFeedbackLink>[1]>;

function fakeDb(otherLinks = 0, jiraSiteUrl: string | null = null) {
  return {
    jiraInstallation: {
      findFirst: vi
        .fn()
        .mockResolvedValue(jiraSiteUrl ? { siteUrl: jiraSiteUrl } : null),
    },
    feedbackLink: {
      count: vi.fn().mockResolvedValue(otherLinks),
      upsert: vi.fn(
        async ({ create }: { create: { provider: string; url: string } }) => ({
          provider: create.provider,
          url: create.url,
        }),
      ),
    },
  } as unknown as FakeDb;
}

describe("upsertFeedbackLink", () => {
  it("stores the address rebuilt from its parts, under the item it names", async () => {
    const db = fakeDb();

    await expect(
      upsertFeedbackLink(
        {
          feedbackId: "feedback_1",
          url: "https://github.com/Acme/Web/pull/12?x=1#discussion_r1",
        },
        db,
      ),
    ).resolves.toEqual({
      provider: "github",
      url: "https://github.com/Acme/Web/pull/12",
    });
    const identity = {
      feedbackId: "feedback_1",
      provider: "github",
      itemKey: "acme/web#12",
    };
    expect(db.feedbackLink.upsert).toHaveBeenCalledWith({
      where: { feedbackId_provider_itemKey: identity },
      create: { ...identity, url: "https://github.com/Acme/Web/pull/12" },
      update: { url: "https://github.com/Acme/Web/pull/12" },
      select: { provider: true, url: true },
    });
  });

  it("stores a Jira issue under its site and its key", async () => {
    const db = fakeDb();
    const url = "https://acme.atlassian.net/browse/PAY-12";

    await expect(
      upsertFeedbackLink(
        {
          feedbackId: "feedback_1",
          url: "https://ACME.atlassian.net/browse/pay-12?atlOrigin=x#c",
        },
        db,
      ),
    ).resolves.toEqual({ provider: "jira", url });
    expect(db.feedbackLink.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: {
          feedbackId: "feedback_1",
          provider: "jira",
          itemKey: "acme.atlassian.net/pay-12",
          url,
        },
      }),
    );
    // Any site Atlassian hosts counts, so nothing is looked up.
    expect(db.jiraInstallation.findFirst).not.toHaveBeenCalled();
  });

  it("accepts another host only when it is the site the feedback's organization connected", async () => {
    const input = {
      feedbackId: "feedback_1",
      url: "https://jira.acme.com/browse/PAY-12",
    };

    const db = fakeDb(0, "https://jira.acme.com");
    await expect(upsertFeedbackLink(input, db)).resolves.toEqual({
      provider: "jira",
      url: input.url,
    });
    expect(db.jiraInstallation.findFirst).toHaveBeenCalledWith({
      where: {
        organization: {
          projects: { some: { feedback: { some: { id: "feedback_1" } } } },
        },
      },
      select: { siteUrl: true },
    });

    for (const site of [null, "https://acme.atlassian.net"]) {
      const other = fakeDb(0, site);
      await expect(upsertFeedbackLink(input, other)).rejects.toThrow(
        BadRequestError,
      );
      expect(other.feedbackLink.upsert).not.toHaveBeenCalled();
    }
  });

  it("refuses any other address, whatever the caller let through", async () => {
    const db = fakeDb();

    await expect(
      upsertFeedbackLink(
        { feedbackId: "feedback_1", url: "javascript:alert(1)" },
        db,
      ),
    ).rejects.toThrow(BadRequestError);
    expect(db.feedbackLink.upsert).not.toHaveBeenCalled();
  });

  it("counts the other links only, so the same one is never refused", async () => {
    const url = "https://github.com/acme/web/pull/12";
    const input = { feedbackId: "feedback_1", url };

    await expect(upsertFeedbackLink(input, fakeDb(20))).rejects.toThrow(
      new ConflictError("A comment holds up to 20 links."),
    );

    const db = fakeDb(19);
    await expect(upsertFeedbackLink(input, db)).resolves.toMatchObject({ url });
    expect(db.feedbackLink.count).toHaveBeenCalledWith({
      where: {
        feedbackId: "feedback_1",
        NOT: {
          feedbackId: "feedback_1",
          provider: "github",
          itemKey: "acme/web#12",
        },
      },
    });
  });
});
