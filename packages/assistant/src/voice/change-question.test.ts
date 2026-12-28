import { beforeEach, describe, expect, it, vi } from "vitest";

import { createChangeQuestion } from "./change-question.js";
import type { Draft } from "./drafts.js";
import type { CommentSubject } from "./feedback.js";
import { PageError } from "./rpc-reply.js";

const actions = {
  onSend: vi.fn<(id: string) => Promise<void>>(),
  onDiscard: vi.fn(),
  onOpen: vi.fn(),
  onShow: vi.fn(),
  onEnlarge: vi.fn(),
  isCovered: () => false,
};
let question: ReturnType<typeof createChangeQuestion>;

const subject = (
  suggestion: CommentSubject["suggestion"] = null,
): CommentSubject => ({
  data: { pageUrl: "https://shop.test/" } as CommentSubject["data"],
  target: null,
  element: null,
  selection: null,
  said: { originalRequest: "green", currentState: "It is white." },
  screenshot: Promise.resolve(null),
  suggestion,
});

const draft = (
  change: Partial<Draft<CommentSubject>> = {},
): Draft<CommentSubject> => ({
  id: "d1",
  subject: subject(),
  content: {
    title: "Make the button green",
    comment: "Give it a solid green background.",
    requestType: "frontend",
  },
  status: "open",
  ...change,
});

beforeEach(() => {
  vi.resetAllMocks();
  actions.onSend.mockResolvedValue(undefined);
  question = createChangeQuestion("bottom-right", actions);
  document.body.replaceChildren(question.row, question.sheet.element);
});

const row = (selector: string) =>
  question.row.querySelector<HTMLElement>(selector);
const press = (name: string, within: Element = question.row) =>
  [...within.querySelectorAll("button")]
    .find(
      (button) =>
        button.getAttribute("aria-label") === name ||
        button.textContent === name,
    )
    ?.click();

describe("createChangeQuestion", () => {
  it("shows one row with how it should be, and no picture without one", () => {
    expect(question.row.hidden).toBe(true);
    question.render(draft());
    expect(question.row.hidden).toBe(false);
    expect(row(".change-title")?.textContent).toBe("Make the button green");
    expect(row(".change-note")?.textContent).toBe("See the whole change");
    expect(row(".change-picture")?.hidden).toBe(true);
  });

  it("says when no picture could be made, for this change only", async () => {
    question.render(draft());
    await vi.waitFor(() =>
      expect(row(".change-note")?.textContent).toBe(
        "No picture could be made.",
      ),
    );
    const screenshot = Promise.resolve(new Blob(["picture"]));
    question.render(draft({ subject: { ...subject(), screenshot } }));
    await screenshot;
    expect(row(".change-note")?.textContent).toBe("See the whole change");
  });

  it("opens all of it on a press, as before and after", async () => {
    question.render(draft());
    row(".change-open")?.click();
    expect(actions.onOpen).toHaveBeenCalledOnce();
    expect(question.sheet.isOpen).toBe(true);
    await vi.waitFor(() =>
      expect(question.sheet.element.textContent).toContain("It is white."),
    );
    press("Accept", question.sheet.element);
    expect(actions.onSend).toHaveBeenCalledWith("d1");
  });

  it("says why it could not be sent, until it is tried again", async () => {
    actions.onSend.mockRejectedValueOnce(new PageError("failed", "No room."));
    question.render(draft());
    press("Accept");
    await vi.waitFor(() =>
      expect(row(".change-note")?.textContent).toBe("No room."),
    );
    question.render(draft({ status: "saving" }));
    expect(row(".change-note")?.textContent).toBe("Sending");
  });

  it("closes both when the change is discarded, by voice too", () => {
    vi.useFakeTimers();
    question.render(draft());
    row(".change-open")?.click();
    question.render(draft({ status: "discarded" }));
    expect(question.sheet.isOpen).toBe(false);
    expect(row(".change-note")?.textContent).toBe("Change discarded");
    expect(row(".change-answers")?.hidden).toBe(true);
    vi.runAllTimers();
    expect(question.row.hidden).toBe(true);
    vi.useRealTimers();
  });

  it("leaves a moment after it was sent, unless another one came", () => {
    vi.useFakeTimers();
    question.render(draft({ status: "saved" }));
    expect(row(".change-note")?.textContent).toBe("Accepted and sent");
    question.render(draft({ id: "d2" }));
    vi.runAllTimers();
    expect(question.row.hidden).toBe(false);
    question.render(draft({ id: "d2", status: "saved" }));
    vi.runAllTimers();
    expect(question.row.hidden).toBe(true);
    vi.useRealTimers();
  });
});
