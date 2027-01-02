import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { openPage, stubDashboard } from "./conversation-test-double.js";
import { FakeRoom } from "./livekit-test-double.js";

vi.mock("livekit-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  Room: (await import("./livekit-test-double.js")).FakeRoom,
}));

const { joined } = FakeRoom;
let dashboard: ReturnType<typeof stubDashboard>;

beforeEach(() => {
  // Not the frames: minutes of them would be drawn.
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "Date", "performance"],
  });
  window.sessionStorage.clear();
  joined.length = 0;
  dashboard = stubDashboard();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const unreachable = () => Promise.reject(new TypeError("Failed to fetch"));
const restarting = () => Promise.resolve(new Response("", { status: 502 }));
const refused = () =>
  Promise.resolve(
    Response.json({ error: "Off.", code: "VOICE_DISABLED" }, { status: 403 }),
  );

/** A conversation that runs, until its room is lost. */
async function loseRoom() {
  const page = openPage();
  await vi.waitFor(() => expect(joined).toHaveLength(1));
  joined[0]?.bringAssistant();
  await vi.advanceTimersByTimeAsync(0);
  joined[0]?.close();
  return page;
}

/** How often the dashboard was asked for a room since it last changed. */
const countStarts = () =>
  dashboard.mock.calls.filter(([url]) => url.endsWith("/voice/sessions"))
    .length;

describe("a conversation whose room was lost", () => {
  it.each([
    ["nothing answers yet", unreachable],
    ["the dashboard restarts", restarting],
  ])("comes back by itself when at first %s", async (_, fail) => {
    const answer = dashboard.getMockImplementation()!;
    const { notice } = await loseRoom();
    dashboard.mockImplementation(fail);
    await vi.advanceTimersByTimeAsync(3000);
    expect(joined).toHaveLength(1);

    dashboard.mockImplementation(answer);
    await vi.advanceTimersByTimeAsync(10_000);
    joined[1]?.bringAssistant();
    await vi.advanceTimersByTimeAsync(10_000);

    expect(joined).toHaveLength(2);
    expect(notice()).toBe("");
  });

  it("is left to the User after the last try", async () => {
    const { notice, press } = await loseRoom();
    dashboard.mockReset().mockImplementation(restarting);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(countStarts()).toBe(3);
    expect(notice()).toBe(
      "The assistant is not responding. Your connection is fine.",
    );

    press("Try again");
    expect(countStarts()).toBe(4);
  });

  it("is not tried again once the dashboard refuses it", async () => {
    const { notice } = await loseRoom();
    dashboard.mockReset().mockImplementation(refused);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(countStarts()).toBe(1);
    expect(notice()).toBe("The assistant is turned off for this project.");
  });
});

it("says at once that a first conversation could not start", async () => {
  dashboard.mockImplementation(restarting);
  const { notice } = openPage();
  await vi.advanceTimersByTimeAsync(0);
  expect(notice()).toBe("The assistant could not start.");
});

describe("the room", () => {
  it("is kept when a link only downloads a file", async () => {
    openPage();
    await vi.waitFor(() => expect(joined).toHaveLength(1));
    window.dispatchEvent(new Event("beforeunload"));
    await vi.advanceTimersByTimeAsync(5000);
    expect(joined).toHaveLength(1);
    expect(joined[0]?.state).toBe("connected");
  });

  it("is left at once when the User goes to another page", async () => {
    openPage();
    await vi.waitFor(() => expect(joined).toHaveLength(1));
    window.dispatchEvent(new Event("pagehide"));
    await vi.advanceTimersByTimeAsync(5000);
    expect(joined[0]?.state).toBe("disconnected");
    // Left on purpose: this page does not call it back.
    expect(joined).toHaveLength(1);
  });

  it("is joined again when Back restores the page", async () => {
    openPage();
    await vi.waitFor(() => expect(joined).toHaveLength(1));
    window.dispatchEvent(new Event("pagehide"));
    await vi.advanceTimersByTimeAsync(5000);
    window.dispatchEvent(new Event("pageshow"));
    await vi.advanceTimersByTimeAsync(5000);
    expect(joined).toHaveLength(2);
    expect(joined[1]?.state).toBe("connected");
  });
});
