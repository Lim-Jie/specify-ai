import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readSession, writeSession } from "../session-store.js";
import { openPage, stubDashboard } from "./conversation-test-double.js";
import { FakeRoom } from "./livekit-test-double.js";

vi.mock("livekit-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  Room: (await import("./livekit-test-double.js")).FakeRoom,
}));
// The frame that a picture is drawn in never loads in jsdom.
vi.mock("./capture.js", () => ({
  capturePage: () => Promise.resolve(null),
  drawWithFallback: () => Promise.resolve(null),
}));

const { joined } = FakeRoom;
const DRAFT = {
  title: "Rename the title",
  comment: "The title should read Coffee.",
  requestType: "frontend",
  originalRequest: "call it coffee",
} as const;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  window.sessionStorage.clear();
  joined.length = 0;
  FakeRoom.isAttended = true;
  stubDashboard();
});
afterEach(() => {
  FakeRoom.isAttended = false;
  vi.restoreAllMocks();
});

async function openConversation() {
  const count = joined.length;
  const page = openPage();
  await vi.waitFor(() => expect(joined).toHaveLength(count + 1));
  return { ...page, room: joined[count]! };
}

const storedLines = () =>
  readSession("project")?.lines.map(({ text }) => text) ?? [];

describe("a change that waits for a yes", () => {
  it("is not gone without a word once the User opens another page", async () => {
    const before = await openConversation();
    await before.room.call("draftComment", DRAFT);
    expect(before.question()).toContain("Rename the title");
    before.voice.destroy();

    const { room, question } = await openConversation();
    expect(question()).toBeNull();
    expect(storedLines()).toEqual([
      "Change not sent. You left the page before accepting it.",
    ]);
    expect(room.told).toEqual([
      { draftId: expect.any(String), decision: "lost" },
    ]);
  });

  it("is told about once", async () => {
    const before = await openConversation();
    await before.room.call("draftComment", DRAFT);
    before.voice.destroy();
    (await openConversation()).voice.destroy();

    const { room } = await openConversation();
    expect(storedLines()).toHaveLength(1);
    expect(room.told).toEqual([]);
  });

  it("leaves nothing to tell once the User answered", async () => {
    const before = await openConversation();
    await before.room.call("draftComment", DRAFT);
    before.press("Discard");
    before.voice.destroy();

    const { room } = await openConversation();
    expect(storedLines()).toEqual([]);
    expect(room.told).toEqual([]);
  });

  it("does not come back in a new conversation", async () => {
    const page = await openConversation();
    await page.room.call("tryChanges", {
      edits: [{ kind: "text", ref: page.refOf("#title"), text: "Coffee" }],
    });
    await page.room.call("draftComment", DRAFT);
    expect(page.question()).toContain("Rename the title");

    page.press("New conversation");
    await vi.waitFor(() => expect(joined).toHaveLength(2));
    expect(page.question()).toBeNull();
    await joined[1]!.call("tryChanges", {
      edits: [{ kind: "text", ref: page.refOf("#text"), text: "Other words" }],
    });
    expect(page.question()).toBeNull();
  });
});

describe("a page that the back button brings back", () => {
  it("does not bring back a conversation that was ended since", async () => {
    const { voice } = await openConversation();
    // On the next page, the User ended it.
    window.sessionStorage.clear();
    voice.destroy();
    expect(readSession("project")).toBeNull();
  });

  it("keeps what was said since", async () => {
    const { voice } = await openConversation();
    const stored = readSession("project")!;
    writeSession({
      ...stored,
      lines: [{ id: "a", role: "user", text: "Said on the next page" }],
    });
    voice.destroy();
    expect(storedLines()).toEqual(["Said on the next page"]);
  });
});
