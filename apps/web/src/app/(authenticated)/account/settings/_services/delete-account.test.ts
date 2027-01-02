import {
  BadRequestError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { beforeEach, describe, expect, it, vi } from "vitest";

const signOut = vi.fn();
const verifyPassword = vi.fn();

vi.mock("@/server/auth", () => ({
  auth: { api: { signOut, verifyPassword } },
}));

const { deleteAccount } = await import("./delete-account");

const removeUser = vi.fn<NonNullable<Parameters<typeof deleteAccount>[1]>>();

const input = {
  userId: "user_1",
  password: "s3cret",
  headers: new Headers(),
};

describe("deleteAccount", () => {
  beforeEach(() => {
    signOut.mockReset().mockResolvedValue({ success: true });
    verifyPassword.mockReset().mockResolvedValue({ status: true });
    removeUser
      .mockReset()
      .mockResolvedValue({ id: "user_1", email: "gone@example.com" });
  });

  it("deletes the account once its password is confirmed, and signs out", async () => {
    await expect(deleteAccount(input, removeUser)).resolves.toEqual({
      success: true,
    });

    expect(verifyPassword).toHaveBeenCalledWith({
      body: { password: "s3cret" },
      headers: input.headers,
    });
    expect(removeUser).toHaveBeenCalledWith({
      userId: "user_1",
    });
    expect(signOut).toHaveBeenCalledWith({ headers: input.headers });
  });

  it("reports a rejected password as a bad request, and deletes nothing", async () => {
    verifyPassword.mockRejectedValue(new Error("Invalid password"));

    await expect(deleteAccount(input, removeUser)).rejects.toThrow(
      new BadRequestError("Password is incorrect."),
    );
    await expect(deleteAccount(input, removeUser)).rejects.toBeInstanceOf(
      BadRequestError,
    );
    expect(removeUser).not.toHaveBeenCalled();
  });

  it("stays signed in when an organization has other members", async () => {
    // Named like the message of a rejected password, which must not win here.
    const refusal = new PreconditionFailedError(
      'The organization "Invalid password" has other members and no other owner.',
    );
    removeUser.mockRejectedValue(refusal);

    await expect(deleteAccount(input, removeUser)).rejects.toBe(refusal);
    expect(signOut).not.toHaveBeenCalled();
  });

  it("asks a social account holder to contact support", async () => {
    verifyPassword.mockRejectedValue(
      new Error("OAuth accounts cannot be removed"),
    );

    await expect(deleteAccount(input, removeUser)).rejects.toThrow(
      new BadRequestError("Please contact support to delete your account."),
    );
  });

  it("answers a password first when the message names a provider too", async () => {
    // The original chain answered the password before the provider, and so
    // does this one.
    verifyPassword.mockRejectedValue(
      new Error("Invalid password for this provider"),
    );

    await expect(deleteAccount(input, removeUser)).rejects.toThrow(
      new BadRequestError("Password is incorrect."),
    );
  });

  it("lets an unexpected failure propagate untranslated", async () => {
    const outage = new Error("the database is unreachable");
    verifyPassword.mockRejectedValue(outage);

    await expect(deleteAccount(input, removeUser)).rejects.toBe(outage);
  });
});
