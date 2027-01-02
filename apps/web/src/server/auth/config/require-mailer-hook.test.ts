import { EMAIL_UNAVAILABLE_MESSAGE } from "@/server/mailer/require-mailer";
import { betterAuth } from "better-auth";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireMailerHook } from "./require-mailer-hook";

const canSendEmail = vi.hoisted(() => vi.fn<() => boolean>());

vi.mock("@/lib/mailer/client", () => ({ canSendEmail }));

const auth = betterAuth({
  baseURL: "https://app.test",
  secret: "a-secret-of-this-test-long-enough-1234",
  user: { changeEmail: { enabled: true } },
  hooks: { before: requireMailerHook },
});

const post = (path: string, body: object) =>
  auth.handler(
    new Request(`https://app.test/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://app.test",
      },
      body: JSON.stringify(body),
    }),
  );

const changeEmail = () =>
  post("/change-email", { newEmail: "new@example.com" });

beforeEach(() => {
  canSendEmail.mockReset();
});

describe("requireMailerHook", () => {
  it("refuses an email change while the server cannot send email", async () => {
    canSendEmail.mockReturnValue(false);

    const response = await changeEmail();

    expect(response.status).toBe(412);
    await expect(response.json()).resolves.toMatchObject({
      message: EMAIL_UNAVAILABLE_MESSAGE,
    });
  });

  it("leaves an email change to Better Auth once it can", async () => {
    canSendEmail.mockReturnValue(true);

    // Nobody is signed in here.
    expect((await changeEmail()).status).toBe(401);
  });

  it("leaves every other request alone", async () => {
    canSendEmail.mockReturnValue(false);

    expect((await post("/sign-out", {})).status).toBe(200);
  });
});
