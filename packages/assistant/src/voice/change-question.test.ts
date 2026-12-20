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
    expect(row(".change-about")?.textContent).toBe(
      "Give it a solid green background.",
    );
    expect(row(".change-picture")?.hidden).toBe(true);
  });

  it("opens all of it on a press, as before and after", async () => {
    question.render(draft());
    row(".change-open")?.click();
    expect(actions.onOpen).toHaveBeenCalledOnce();
    expect(question.sheet.isOpen).toBe(true);
    await vi.waitFor(() =>
      expect(question.sheet.element.textContent).toContain("It is white."),
    );
    press("Send", question.sheet.element);
    expect(actions.onSend).toHaveBeenCalledWith("d1");
  });

  it("says why it could not be sent, until it is tried again", async () => {
    actions.onSend.mockRejectedValueOnce(new PageError("failed", "No room."));
    question.render(draft());
    press("Send");
    await vi.waitFor(() =>
      expect(row(".change-about")?.textContent).toBe("No room."),
    );
    question.render(draft({ status: "saving" }));
    expect(row(".change-about")?.textContent).toBe("Sending");
  });

  it("closes both when the change is discarded, by voice too", () => {
    question.render(draft());
    row(".change-open")?.click();
    question.render(draft({ status: "discarded" }));
    expect(question.row.hidden).toBe(true);
    expect(question.sheet.isOpen).toBe(false);
  });

  it("leaves a moment after it was sent, unless another one came", () => {
    vi.useFakeTimers();
    question.render(draft({ status: "saved" }));
    expect(row(".change-about")?.textContent).toBe("Sent");
    question.render(draft({ id: "d2" }));
    vi.runAllTimers();
    expect(question.row.hidden).toBe(false);
    question.render(draft({ id: "d2", status: "saved" }));
    vi.runAllTimers();
    expect(question.row.hidden).toBe(true);
    vi.useRealTimers();
  });
});
