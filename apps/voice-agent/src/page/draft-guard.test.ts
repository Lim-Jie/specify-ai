import { beforeEach, expect, it } from "vitest";

import { DraftGuard } from "./draft-guard.js";

const draft = (id: string) => ({
  id,
  title: `Title of ${id}`,
  comment: "It should be green.",
  hasChanges: false,
});

let drafts: DraftGuard;

beforeEach(() => {
  drafts = new DraftGuard();
});

it("tells once about a draft the User sent on the screen", () => {
  drafts.opened(draft("d1"));
  drafts.pressed("d1", "saved");
  expect(drafts.draft).toBeNull();
  expect(drafts.lastPress?.draft.title).toBe("Title of d1");
  expect(drafts.takePresses()).toEqual([
    { draft: draft("d1"), decision: "saved" },
  ]);
  expect(drafts.takePresses()).toEqual([]);
  expect(drafts.lastPress).toBeUndefined();
});

it("does not take a press on one draft as an answer to the next", () => {
  drafts.opened(draft("d1"));
  drafts.opened(draft("d2"));
  drafts.pressed("d1", "saved");
  expect(drafts.draft?.id).toBe("d2");
  expect(drafts.canSave).toBe(false);
  expect(drafts.takePresses()).toHaveLength(1);
});

it("keeps both of two drafts that were decided quickly", () => {
  drafts.opened(draft("d1"));
  drafts.pressed("d1", "saved");
  drafts.opened(draft("d2"));
  drafts.pressed("d2", "discarded");
  expect(
    drafts.takePresses().map((press) => [press.draft.id, press.decision]),
  ).toEqual([
    ["d1", "saved"],
    ["d2", "discarded"],
  ]);
});

it("leaves it to Claude to tell what they both decided at once", () => {
  drafts.opened(draft("d1"));
  drafts.closed("d1");
  drafts.pressed("d1", "saved");
  expect(drafts.lastPress).toBeUndefined();

  drafts.opened(draft("d2"));
  drafts.pressed("d2", "saved");
  drafts.closed("d2");
  expect(drafts.lastPress).toBeUndefined();
});

it("knows nothing of a draft it never opened", () => {
  drafts.opened(draft("d1"));
  drafts.pressed("another", "saved");
  expect(drafts.draft?.id).toBe("d1");
  expect(drafts.takePresses()).toEqual([]);
});
