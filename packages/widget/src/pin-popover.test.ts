// @vitest-environment jsdom
import { DEFAULT_LABELS } from "@workspace/widget-core";
import type { FeedbackItem, FeedbackStatus } from "@workspace/widget-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createPinPopover } from "./pin-popover.js";

const REFUSAL = "The team has already reviewed this feedback.";

function item(status: FeedbackStatus) {
  return {
    id: "fb_1",
    status,
    comment: "Make the logo bigger",
    reviewer: { id: "reviewer_1", name: "Maya" },
  } as FeedbackItem;
}

describe("createPinPopover", () => {
  let shadow: ShadowRoot;
  let popover: ReturnType<typeof createPinPopover>;
  const onSave = vi.fn();
  const onDelete = vi.fn();

  beforeEach(() => {
    const host = document.createElement("div");
    document.body.replaceChildren(host);
    shadow = host.attachShadow({ mode: "open" });
    onSave.mockReset();
    onDelete.mockReset();
    popover = createPinPopover(document, shadow, DEFAULT_LABELS, {
      onSave,
      onDelete,
      onClose: () => {},
    });
  });
  afterEach(() => popover.close());

  function open(status: FeedbackStatus) {
    popover.open(item(status), {
      follow: () => () => {},
      returnFocus: () => {},
    });
  }

  /** The buttons that can be seen, by their name. */
  function buttons() {
    return [...shadow.querySelectorAll("button")]
      .filter((button) => !button.closest("[hidden]"))
      .map((button) => button.getAttribute("aria-label") ?? button.textContent);
  }

  function press(name: string) {
    [...shadow.querySelectorAll("button")]
      .find(
        (button) => !button.closest("[hidden]") && button.textContent === name,
      )
      ?.click();
  }

  const statusName = () => shadow.querySelector(".status-name")?.textContent;
  const focused = () =>
    shadow.activeElement?.getAttribute("aria-label") ??
    shadow.activeElement?.textContent;

  it("offers to edit and delete a New Feedback", () => {
    open("new");

    expect(buttons()).toEqual(["Close", "Edit", "Delete"]);
    expect(focused()).toBe("Edit");
  });

  it.each([
    ["approved", "Approved"],
    ["partially_approved", "Partially approved"],
    ["rejected", "Rejected"],
    ["in_progress", "In progress"],
  ] as const)("only shows a Feedback %s", (status, name) => {
    open(status);

    expect(statusName()).toBe(name);
    expect(buttons()).toEqual(["Close"]);
    expect(focused()).toBe("Close");
  });

  it("follows a decision made while it is open, and keeps the focus", () => {
    open("new");
    popover.sync([item("approved")]);

    expect(statusName()).toBe("Approved");
    expect(buttons()).toEqual(["Close"]);
    expect(focused()).toBe("Close");
  });

  it("shows why an edit was refused beside the decision, with the words kept", async () => {
    onSave.mockRejectedValue(new Error(REFUSAL));
    open("new");
    press("Edit");
    const textarea = shadow.querySelector("textarea");
    if (!textarea) throw new Error("no textarea");
    textarea.value = "Make the logo smaller";
    press("Save");
    await vi.waitFor(() =>
      expect(shadow.querySelector("[role=alert]")?.textContent).toBe(REFUSAL),
    );
    popover.sync([item("rejected")]);

    expect(statusName()).toBe("Rejected");
    expect(shadow.querySelector("[role=alert]")?.textContent).toBe(REFUSAL);
    expect(textarea.value).toBe("Make the logo smaller");

    press("Cancel");
    expect(buttons()).toEqual(["Close"]);
    expect(focused()).toBe("Close");
  });
});
