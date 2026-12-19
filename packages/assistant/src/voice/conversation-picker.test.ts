import type { PastConversation } from "@workspace/voice-protocol";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createConversationPicker, formatWhen } from "./conversation-picker.js";

const past: PastConversation[] = [
  {
    id: "c1",
    title: "Hide the prices",
    lastActivityAt: "2026-12-18T10:00:00Z",
  },
  { id: "c2", title: "Bigger button", lastActivityAt: "2026-12-17T10:00:00Z" },
];
const list = vi.fn<() => Promise<PastConversation[]>>();
const onPick = vi.fn<(conversation: PastConversation) => Promise<void>>();

beforeEach(() => {
  list.mockReset().mockResolvedValue(past);
  onPick.mockReset().mockResolvedValue(undefined);
});

const rowsOf = (panel: Element) => [
  ...panel.querySelectorAll<HTMLButtonElement>(".past-row"),
];
const statusOf = (panel: Element) =>
  panel.querySelector(".past-status")?.textContent;

describe("createConversationPicker", () => {
  it("lists the earlier conversations and opens the chosen one", async () => {
    const { panel, open, toggle } = createConversationPicker({ list, onPick });
    await open();
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(
      rowsOf(panel).map((row) => row.querySelector(".past-title")?.textContent),
    ).toEqual(["Hide the prices", "Bigger button"]);

    rowsOf(panel)[1]?.click();
    expect(onPick).toHaveBeenCalledWith(past[1]);
    await vi.waitFor(() => expect(panel.hidden).toBe(true));
  });

  it("stays away when nobody asked and there is nothing to choose", async () => {
    list.mockResolvedValue([]);
    const { panel, open } = createConversationPicker({ list, onPick });
    await open({ quietly: true });
    expect(panel.hidden).toBe(true);
    await open();
    expect(statusOf(panel)).toBe("There are no earlier conversations.");
  });

  it("drops an answer that comes after it was closed", async () => {
    const { panel, open, close } = createConversationPicker({ list, onPick });
    const opening = open({ quietly: true });
    close();
    await opening;
    expect(panel.hidden).toBe(true);
  });

  it("says so when the list or a conversation cannot be loaded", async () => {
    const { panel, open } = createConversationPicker({ list, onPick });
    list.mockRejectedValueOnce(new Error("offline"));
    await open();
    expect(statusOf(panel)).toBe("Earlier conversations could not be loaded.");

    onPick.mockRejectedValue(new Error("gone"));
    await open();
    rowsOf(panel)[0]?.click();
    await vi.waitFor(() =>
      expect(statusOf(panel)).toBe(
        "This conversation could not be opened. Try again.",
      ),
    );
    expect(panel.hidden).toBe(false);
  });
});

describe("formatWhen", () => {
  const now = new Date(2026, 11, 20, 9, 0);

  it.each([
    ["Today", new Date(2026, 11, 20, 3, 1)],
    ["Yesterday", new Date(2026, 11, 19, 23, 59)],
  ])("calls the day %s", (day, at) => {
    expect(formatWhen(at, now).startsWith(`${day}, `)).toBe(true);
  });

  it("gives the date from two days back", () => {
    expect(formatWhen(new Date(2026, 11, 18, 23, 59), now)).toContain("18");
  });
});
