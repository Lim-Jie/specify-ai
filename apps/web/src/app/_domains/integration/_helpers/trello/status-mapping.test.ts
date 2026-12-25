import { describe, expect, it } from "vitest";
import {
  feedbackStatusFromTrelloCard,
  isTrelloCardMirroring,
  leavesTrelloCardInPlace,
  resolveTrelloCardWrites,
  type TrelloCardState,
  type TrelloCardWrites,
  type TrelloListMapping,
} from "./status-mapping";
import {
  type FeedbackStatus,
  FeedbackStatusEnum,
} from "@/app/_domains/feedback";

const mapping: TrelloListMapping = {
  newListId: "list_new",
  inProgressListId: "list_in_progress",
  resolvedListId: "list_resolved",
};

const withoutInProgress: TrelloListMapping = {
  ...mapping,
  inProgressListId: null,
};

describe("resolveTrelloCardWrites", () => {
  const rows: Array<{
    name: string;
    status: FeedbackStatus;
    mapping: TrelloListMapping;
    writes: TrelloCardWrites;
  }> = [
    {
      name: "moves a new Feedback to the new list, open and not complete",
      status: "new",
      mapping,
      writes: { listId: "list_new", closed: false, dueComplete: false },
    },
    {
      name: "keeps an approved Feedback where New has it",
      status: "approved",
      mapping,
      writes: { listId: "list_new", closed: false, dueComplete: false },
    },
    {
      name: "keeps a partially approved Feedback where New has it",
      status: "partially_approved",
      mapping,
      writes: { listId: "list_new", closed: false, dueComplete: false },
    },
    {
      name: "archives the card of a rejected Feedback and leaves its list",
      status: "rejected",
      mapping,
      writes: { closed: true },
    },
    {
      name: "moves an in_progress Feedback to the in_progress list",
      status: "in_progress",
      mapping,
      writes: { listId: "list_in_progress", closed: false, dueComplete: false },
    },
    {
      name: "leaves the list alone for in_progress when no list is mapped",
      status: "in_progress",
      mapping: withoutInProgress,
      writes: { listId: undefined, closed: false, dueComplete: false },
    },
    {
      name: "moves a resolved Feedback to the resolved list and marks it complete",
      status: "resolved",
      mapping,
      writes: { listId: "list_resolved", closed: false, dueComplete: true },
    },
    {
      name: "archives the card of an Archived Feedback and leaves its list",
      status: "closed",
      mapping,
      writes: { closed: true },
    },
  ];

  it.each(rows)("$name", ({ status, mapping, writes }) => {
    expect(resolveTrelloCardWrites(status, mapping)).toEqual(writes);
  });

  it("unarchives a restored Feedback into the new list", () => {
    const writes = resolveTrelloCardWrites("new", mapping);

    expect(writes.closed).toBe(false);
    expect(writes.listId).toBe("list_new");
  });
});

const openIn = (listId: string): TrelloCardState => ({
  listId,
  archived: false,
});
const archivedIn = (listId: string): TrelloCardState => ({
  listId,
  archived: true,
});

const notStarted: FeedbackStatus[] = ["new", "approved", "partially_approved"];

describe("isTrelloCardMirroring", () => {
  const rows: Array<{
    name: string;
    card: TrelloCardState;
    mapping?: TrelloListMapping;
    mirrors: FeedbackStatus[];
  }> = [
    {
      name: "an open card in the new list mirrors new and a decision to do the work",
      card: openIn("list_new"),
      mirrors: notStarted,
    },
    {
      name: "an open card in the in_progress list mirrors in_progress",
      card: openIn("list_in_progress"),
      mirrors: ["in_progress"],
    },
    {
      name: "an open card in the resolved list mirrors resolved",
      card: openIn("list_resolved"),
      mirrors: ["resolved"],
    },
    {
      name: "an open card in an unmapped list mirrors every open Status",
      card: openIn("list_qa"),
      mirrors: [...notStarted, "in_progress", "resolved"],
    },
    {
      name: "an open card left in an unmapped list mirrors in_progress on a board with no in_progress list",
      card: openIn("list_qa"),
      mapping: withoutInProgress,
      mirrors: [...notStarted, "in_progress", "resolved"],
    },
    {
      name: "the new list keeps naming new on a board with no in_progress list, so a move there applies",
      card: openIn("list_new"),
      mapping: withoutInProgress,
      mirrors: notStarted,
    },
    {
      name: "a card archived from the resolved list mirrors rejected, resolved and Archived",
      card: archivedIn("list_resolved"),
      mirrors: ["rejected", "resolved", "closed"],
    },
    {
      name: "a card archived from any other list mirrors rejected and Archived",
      card: archivedIn("list_new"),
      mirrors: ["rejected", "closed"],
    },
    {
      name: "a card archived from an unmapped list mirrors rejected and Archived",
      card: archivedIn("list_qa"),
      mirrors: ["rejected", "closed"],
    },
  ];

  it.each(rows)("$name", ({ card, mapping: rowMapping, mirrors }) => {
    const mirrored = FeedbackStatusEnum.options.filter((status) =>
      isTrelloCardMirroring(card, status, rowMapping ?? mapping),
    );
    expect(mirrored).toEqual(mirrors);
  });
});

describe("feedbackStatusFromTrelloCard", () => {
  const rows: Array<{
    name: string;
    card: TrelloCardState;
    mapping?: TrelloListMapping;
    status: FeedbackStatus | null;
  }> = [
    {
      name: "the new list implies new",
      card: openIn("list_new"),
      status: "new",
    },
    {
      name: "the in_progress list implies in_progress",
      card: openIn("list_in_progress"),
      status: "in_progress",
    },
    {
      name: "the resolved list implies resolved",
      card: openIn("list_resolved"),
      status: "resolved",
    },
    {
      name: "an unmapped list implies no Status",
      card: openIn("list_qa"),
      status: null,
    },
    {
      name: "the old in_progress list is unmapped when the link maps none",
      card: openIn("list_in_progress"),
      mapping: withoutInProgress,
      status: null,
    },
    {
      name: "a card archived from the resolved list implies no Status",
      card: archivedIn("list_resolved"),
      status: null,
    },
    {
      name: "a card archived from the new list implies Archived",
      card: archivedIn("list_new"),
      status: "closed",
    },
    {
      name: "a card archived from an unmapped list implies Archived",
      card: archivedIn("list_qa"),
      status: "closed",
    },
  ];

  it.each(rows)("$name", ({ card, mapping: rowMapping, status }) => {
    expect(feedbackStatusFromTrelloCard(card, rowMapping ?? mapping)).toBe(
      status,
    );
  });
});

describe("leavesTrelloCardInPlace", () => {
  const rows: Array<{
    name: string;
    card: TrelloCardState;
    from: FeedbackStatus | null;
    to: FeedbackStatus;
    mapping?: TrelloListMapping;
    leaves: boolean;
  }> = [
    {
      name: "leaves the card for in_progress on a board with no in_progress list",
      card: openIn("list_new"),
      from: "new",
      to: "in_progress",
      mapping: withoutInProgress,
      leaves: true,
    },
    {
      name: "brings an archived card back for in_progress on that board",
      card: archivedIn("list_new"),
      from: "closed",
      to: "in_progress",
      mapping: withoutInProgress,
      leaves: false,
    },
    {
      name: "moves the card for in_progress when the board maps a list",
      card: openIn("list_new"),
      from: "new",
      to: "in_progress",
      leaves: false,
    },
    {
      name: "moves the card for every other Status on a board with no in_progress list",
      card: openIn("list_resolved"),
      from: "resolved",
      to: "new",
      mapping: withoutInProgress,
      leaves: false,
    },
    {
      name: "leaves a card the team moved to an unmapped list when its Feedback is approved",
      card: openIn("list_qa"),
      from: "new",
      to: "approved",
      leaves: true,
    },
    {
      name: "leaves an archived card when an Archived Feedback is rejected",
      card: archivedIn("list_new"),
      from: "closed",
      to: "rejected",
      leaves: true,
    },
    {
      name: "moves a card back to the new list when a started Feedback is approved",
      card: openIn("list_qa"),
      from: "in_progress",
      to: "approved",
      leaves: false,
    },
    {
      name: "moves a card that drifted off the new list when its Feedback is approved",
      card: openIn("list_resolved"),
      from: "new",
      to: "approved",
      leaves: false,
    },
    {
      name: "moves the card when the team sets the same Status again",
      card: openIn("list_qa"),
      from: "approved",
      to: "approved",
      leaves: false,
    },
    {
      name: "moves a card that never converged",
      card: openIn("list_qa"),
      from: null,
      to: "approved",
      leaves: false,
    },
  ];

  it.each(rows)("$name", ({ card, from, to, mapping: rowMapping, leaves }) => {
    expect(
      leavesTrelloCardInPlace({
        card,
        from,
        to,
        mapping: rowMapping ?? mapping,
      }),
    ).toBe(leaves);
  });
});
