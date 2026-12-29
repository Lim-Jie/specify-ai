import { describe, expect, it } from "vitest";
import { describeServiceConnection } from "./service-connection";

const createdAt = new Date("2026-12-22T10:00:00.000Z");

describe("describeServiceConnection", () => {
  it("says what is not connected", () => {
    expect(describeServiceConnection(null)).toMatchObject({
      isConnected: false,
      needsAttention: false,
      label: "Not connected",
    });
  });

  it.each([{}, { healthState: "connected" }, { needsReconnect: false }])(
    "takes %j for a working connection",
    (facts) => {
      expect(describeServiceConnection({ createdAt, ...facts })).toMatchObject({
        isConnected: true,
        needsAttention: false,
      });
    },
  );

  it.each([
    [{ healthState: "reconnect_required" }, "Reconnection required"],
    [{ needsReconnect: true }, "Reconnection required"],
    [
      { healthState: "connected", isTokenReadable: false },
      "Reconnection required",
    ],
    [{ healthState: "pending_site_selection" }, "Choose a site"],
  ])("asks for attention with %j", (facts, label) => {
    expect(describeServiceConnection({ createdAt, ...facts })).toEqual({
      isConnected: false,
      needsAttention: true,
      label,
    });
  });
});
