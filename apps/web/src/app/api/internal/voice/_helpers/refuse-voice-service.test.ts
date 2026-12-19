import { describe, expect, it } from "vitest";
import { refuseVoiceService } from "./refuse-voice-service";

const SECRET = "a-long-service-secret";
const statusFor = (authorization: string | null, secret?: string) =>
  refuseVoiceService(
    new Headers(authorization ? { authorization } : {}),
    secret,
  )?.status;

describe("refuseVoiceService", () => {
  it("lets the voice agent through", () => {
    expect(statusFor(`Bearer ${SECRET}`, SECRET)).toBeUndefined();
  });

  it.each([null, SECRET, "Bearer ", "Bearer wrong", `Bearer ${SECRET}x`])(
    "answers 401 to %j",
    (authorization) => {
      expect(statusFor(authorization, SECRET)).toBe(401);
    },
  );

  it.each([undefined, ""])(
    "answers 503 while the secret is %j, whatever is sent",
    (secret) => {
      expect(statusFor("Bearer ", secret)).toBe(503);
      expect(statusFor("Bearer undefined", secret)).toBe(503);
    },
  );
});
