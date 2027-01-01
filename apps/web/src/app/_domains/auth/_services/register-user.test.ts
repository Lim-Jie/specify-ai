import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { EMAIL_UNAVAILABLE_MESSAGE } from "@/server/mailer/require-mailer";
import { beforeEach, describe, expect, it, vi } from "vitest";

const signUpEmail = vi.fn();
const canSendEmail = vi.hoisted(() => vi.fn<() => boolean>());

vi.mock("@/server/auth", () => ({ auth: { api: { signUpEmail } } }));
vi.mock("@/lib/mailer/client", () => ({ canSendEmail }));

const { registerUser } = await import("./register-user");

const input = { email: "ada@example.com", password: "a long password" };

describe("registerUser", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("creates no account while the server cannot send email", async () => {
    canSendEmail.mockReturnValue(false);

    await expect(registerUser(input)).rejects.toThrow(
      new PreconditionFailedError(EMAIL_UNAVAILABLE_MESSAGE),
    );
    expect(signUpEmail).not.toHaveBeenCalled();
  });

  it("creates the account once it can", async () => {
    canSendEmail.mockReturnValue(true);
    signUpEmail.mockResolvedValue({ user: { id: "user_1" } });

    await expect(registerUser(input)).resolves.toEqual({ id: "user_1" });
  });
});
