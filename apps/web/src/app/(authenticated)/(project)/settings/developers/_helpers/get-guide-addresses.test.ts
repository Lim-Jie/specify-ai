import { describe, expect, it } from "vitest";
import { getDashboardHosting, getGuideAddresses } from "./get-guide-addresses";

describe("getGuideAddresses", () => {
  it("always shows the cloud's own dashboard in the Cloud guide", () => {
    for (const instanceOrigin of [
      "",
      "http://localhost:3100",
      "https://specify.acme.com",
    ]) {
      expect(
        getGuideAddresses({ hosting: "cloud", instanceOrigin, voiceUrl: null }),
      ).toEqual({
        origin: "https://specify.ai",
        voiceAddress: "wss://*.specify.ai",
      });
    }
  });

  it("shows the cloud's own voice server when the guide runs there", () => {
    expect(
      getGuideAddresses({
        hosting: "cloud",
        instanceOrigin: "https://specify.ai",
        voiceUrl: "wss://voice.specify.ai",
      }).voiceAddress,
    ).toBe("wss://voice.specify.ai");
  });

  it("shows a self-hoster their own server", () => {
    expect(
      getGuideAddresses({
        hosting: "self-hosted",
        instanceOrigin: "https://specify.acme.com",
        voiceUrl: "wss://voice.acme.com",
      }),
    ).toEqual({
      origin: "https://specify.acme.com",
      voiceAddress: "wss://voice.acme.com",
    });
  });

  it.each(["", "http://localhost:3100", "https://specify.ai"])(
    "shows a stand-in server in the Self-hosted guide on %j",
    (instanceOrigin) => {
      expect(
        getGuideAddresses({
          hosting: "self-hosted",
          instanceOrigin,
          voiceUrl: "ws://localhost:7880",
        }),
      ).toEqual({
        origin: "https://specify.example.com",
        voiceAddress: "wss://livekit.example.com",
      });
    },
  );

  it("shows the local dashboard, on the port it runs on", () => {
    expect(
      getGuideAddresses({
        hosting: "local",
        instanceOrigin: "http://localhost:3000",
        voiceUrl: "ws://localhost:7880",
      }),
    ).toEqual({
      origin: "http://localhost:3000",
      voiceAddress: "ws://localhost:7880",
    });
    expect(
      getGuideAddresses({
        hosting: "local",
        instanceOrigin: "https://specify.ai",
        voiceUrl: "wss://voice.specify.ai",
      }),
    ).toEqual({
      origin: "http://localhost:3100",
      voiceAddress: "ws://localhost:7880",
    });
  });
});

describe("getDashboardHosting", () => {
  it.each([
    ["https://specify.ai", "cloud"],
    ["https://specify.acme.com", "self-hosted"],
    ["http://localhost:3100", "local"],
    ["http://127.0.0.1:3000", "local"],
    ["", null],
  ])("says who runs the dashboard on %j", (origin, hosting) => {
    expect(getDashboardHosting(origin)).toBe(hosting);
  });
});
