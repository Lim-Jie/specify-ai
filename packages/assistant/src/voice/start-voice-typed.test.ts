import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { openPage, stubDashboard } from "./conversation-test-double.js";
import { FakeRoom } from "./livekit-test-double.js";

vi.mock("livekit-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  Room: (await import("./livekit-test-double.js")).FakeRoom,
}));

const { joined } = FakeRoom;

beforeEach(() => {
  // Not the frames: minutes of them would be drawn.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  window.sessionStorage.clear();
  joined.length = 0;
  stubDashboard();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function openConversation() {
  const count = joined.length;
  const page = openPage();
  await vi.waitFor(() => expect(joined).toHaveLength(count + 1));
  return { ...page, room: joined[count]! };
}

const received = () => joined.map((room) => room.received);

describe("a typed message", () => {
  it("waits for the assistant, and reaches it once", async () => {
    const { room, type } = await openConversation();
    type("Make the title blue");
    await vi.advanceTimersByTimeAsync(1000);
    type("And larger");
    await vi.advanceTimersByTimeAsync(1000);
    expect(room.received).toEqual([]);

    room.bringAssistant();
    room.bringAssistant();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(room.received).toEqual(["Make the title blue", "And larger"]);
  });

  it("is sent again when it did not get through", async () => {
    const { room, type } = await openConversation();
    room.bringAssistant();
    room.broken = new Error("could not establish Publisher connection");
    type("Make the title blue");
    await vi.advanceTimersByTimeAsync(1000);
    expect(room.received).toEqual([]);

    room.broken = null;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(room.received).toEqual(["Make the title blue"]);
  });

  it("goes to the next room when its own is lost before it got through", async () => {
    const { room, type } = await openConversation();
    room.bringAssistant();
    room.broken = new Error("could not establish Publisher connection");
    type("Make the title blue");
    await vi.advanceTimersByTimeAsync(0);
    room.close();
    await vi.advanceTimersByTimeAsync(3000);
    joined[1]?.bringAssistant();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(received()).toEqual([[], ["Make the title blue"]]);
  });

  it("goes along to the next page when the assistant had not come yet", async () => {
    const before = await openConversation();
    before.type("Make the title blue");
    // The User follows a link of the site.
    before.room.close();
    before.voice.destroy();

    const { room } = await openConversation();
    room.bringAssistant();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(received()).toEqual([[], ["Make the title blue"]]);
  });

  it("is not sent again from the next page once it got through", async () => {
    const before = await openConversation();
    before.room.bringAssistant();
    before.type("Make the title blue");
    await vi.advanceTimersByTimeAsync(0);
    before.voice.destroy();

    const { room } = await openConversation();
    room.bringAssistant();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(received()).toEqual([["Make the title blue"], []]);
  });

  it("stays in the conversation it was typed in", async () => {
    const { type, press } = await openConversation();
    type("Make the title blue");
    press("New conversation");
    await vi.waitFor(() => expect(joined).toHaveLength(2));
    joined[1]?.bringAssistant();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(received()).toEqual([[], []]);
  });

  it("calls the assistant again when it did not come after every try", async () => {
    const { type } = await openConversation();
    // Each room is waited in for 25 seconds, with a longer pause after each.
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(joined).toHaveLength(4);

    type("Are you there?");
    await vi.waitFor(() => expect(joined).toHaveLength(5));
    joined[4]?.bringAssistant();
    await vi.advanceTimersByTimeAsync(1000);
    expect(joined[4]?.received).toEqual(["Are you there?"]);
  });
});
