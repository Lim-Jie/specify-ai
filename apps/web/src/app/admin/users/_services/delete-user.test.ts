import { NotFoundError } from "@/server/errors/domain-errors";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteUser } from "./delete-user";

const removeUser = vi.fn<NonNullable<Parameters<typeof deleteUser>[2]>>();

function fakeDb(user: { id: string } | null) {
  return {
    user: { findUnique: vi.fn().mockResolvedValue(user) },
  } as unknown as NonNullable<Parameters<typeof deleteUser>[1]>;
}

describe("deleteUser", () => {
  beforeEach(() => {
    removeUser.mockReset();
  });

  it("reports an unknown User as a not found domain error", async () => {
    await expect(
      deleteUser({ userId: "absent" }, fakeDb(null), removeUser),
    ).rejects.toThrow(new NotFoundError("User not found"));
    expect(removeUser).not.toHaveBeenCalled();
  });

  it("deletes the User with their organizations, and returns the identifiers", async () => {
    const db = fakeDb({ id: "user_1" });
    const user = { id: "user_1", email: "gone@example.com" };
    removeUser.mockResolvedValue(user);

    await expect(
      deleteUser({ userId: "user_1" }, db, removeUser),
    ).resolves.toEqual({
      success: true,
      user,
    });
    expect(removeUser).toHaveBeenCalledWith({ userId: "user_1" }, db);
  });
});
