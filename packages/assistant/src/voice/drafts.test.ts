import { describe, expect, it, vi } from "vitest";

import { createDrafts } from "./drafts.js";
import type { DraftContent } from "./drafts.js";

const CONTENT: DraftContent = {
  title: "Larger menu",
  comment: "Make the menu larger.",
  requestType: "frontend",
};

function setUp() {
  const save = vi.fn<
    (subject: string, content: DraftContent, draftId: string) => Promise<string>
  >(() => Promise.resolve("fb_1"));
  const onChange = vi.fn();
  const drafts = createDrafts<string>({ save, onChange });
  return { drafts, save, onChange };
}

describe("createDrafts", () => {
  it("saves what was drafted", async () => {
    const { drafts, save } = setUp();
    const { id } = drafts.open("menu", CONTENT);
    await expect(drafts.save(id)).resolves.toBe("fb_1");
    expect(save).toHaveBeenCalledWith("menu", CONTENT, id);
  });

  it("saves once when voice and the button both say yes", async () => {
    const { drafts, save } = setUp();
    const { id } = drafts.open("menu", CONTENT);
    const both = await Promise.all([drafts.save(id), drafts.save(id)]);
    expect(both).toEqual(["fb_1", "fb_1"]);
    await expect(drafts.save(id)).resolves.toBe("fb_1");
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("opens again after a failed save", async () => {
    const { drafts, save } = setUp();
    save.mockRejectedValueOnce(new Error("offline"));
    const { id } = drafts.open("menu", CONTENT);
    await expect(drafts.save(id)).rejects.toThrow("offline");
    expect(drafts.current?.status).toBe("open");
    await expect(drafts.save(id)).resolves.toBe("fb_1");
    // The same one, by which the dashboard knows what it saved already.
    expect(save.mock.calls.map(([, , draftId]) => draftId)).toEqual([id, id]);
  });

  it("forgets a discarded or replaced draft", () => {
    const { drafts } = setUp();
    const first = drafts.open("menu", CONTENT);
    const second = drafts.open("footer", CONTENT);
    expect(() => drafts.save(first.id)).toThrow("no longer open");
    drafts.discard(second.id);
    expect(() => drafts.save(second.id)).toThrow("no longer open");
  });

  it("cannot discard what is saved", async () => {
    const { drafts } = setUp();
    const { id } = drafts.open("menu", CONTENT);
    await drafts.save(id);
    expect(() => drafts.discard(id)).toThrow("already saved");
  });
});
