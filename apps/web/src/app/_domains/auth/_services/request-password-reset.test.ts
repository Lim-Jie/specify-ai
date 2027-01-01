import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { EMAIL_UNAVAILABLE_MESSAGE } from "@/server/mailer/require-mailer";
import { beforeEach, describe, expect, it, vi } from "vitest";

const requestPasswordResetApi = vi.fn();
const canSendEmail = vi.hoisted(() => vi.fn<() => boolean>());

vi.mock("@/server/auth", () => ({
  auth: { api: { requestPasswordReset: requestPasswordResetApi } },
}));
vi.mock("@/lib/mailer/client", () => ({ canSendEmail }));

const { requestPasswordReset } = await import("./request-password-reset");

const input = { email: "ada@example.com", headers: new Headers() };

describe("requestPasswordReset", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("makes no reset link while the server cannot send email", async () => {
    canSendEmail.mockReturnValue(false);

    await expect(requestPasswordReset(input)).rejects.toThrow(
      new PreconditionFailedError(EMAIL_UNAVAILABLE_MESSAGE),
    );
    expect(requestPasswordResetApi).not.toHaveBeenCalled();
  });

  it("asks for the link once it can", async () => {
    canSendEmail.mockReturnValue(true);
    requestPasswordResetApi.mockResolvedValue({ status: true });

    await expect(requestPasswordReset(input)).resolves.toEqual({
      status: true,
    });
  });
});
