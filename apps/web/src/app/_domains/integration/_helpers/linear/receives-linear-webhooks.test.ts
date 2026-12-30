import { describe, expect, it } from "vitest";

import { receivesLinearWebhooks } from "./receives-linear-webhooks";

const signingSecret = "secret";

describe("receivesLinearWebhooks", () => {
  it("answers yes for a public https address with a signing secret", () => {
    expect(
      receivesLinearWebhooks({
        baseUrl: "https://specify.example.com",
        signingSecret,
      }),
    ).toBe(true);
  });

  it.each([
    "http://localhost:3100",
    "https://localhost:3100",
    "http://specify.example.com",
    "https://192.168.1.20",
    "https://10.0.0.4:3000",
    "https://127.0.0.1",
    "https://[::1]",
    "https://specify.internal",
    "https://nas.local",
  ])("answers no for %s", (baseUrl) => {
    expect(receivesLinearWebhooks({ baseUrl, signingSecret })).toBe(false);
  });

  it.each([undefined, ""])(
    "answers no without a signing secret (%s)",
    (missing) => {
      expect(
        receivesLinearWebhooks({
          baseUrl: "https://specify.example.com",
          signingSecret: missing,
        }),
      ).toBe(false);
    },
  );
});
