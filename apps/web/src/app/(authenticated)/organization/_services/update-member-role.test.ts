import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { updateMemberRole } from "./update-member-role";

type FakeDb = NonNullable<Parameters<typeof updateMemberRole>[1]>;
type MemberRow = {
  id: string;
  organizationId: string;
  userId: string;
  role: string;
};

const member = (id: string, role: string): MemberRow => ({
  id: `member_${id}`,
  organizationId: "org_1",
  userId: `user_${id}`,
  role,
});

function fakeDb(members: MemberRow[]) {
  return {
    member: {
      findFirst: async ({ where }: { where: Partial<MemberRow> }) =>
        members.find((row) =>
          Object.entries(where).every(
            ([field, value]) => row[field as keyof MemberRow] === value,
          ),
        ) ?? null,
      update: vi.fn(async ({ data }: { data: { role: string } }) => ({
        ...members[0],
        ...data,
      })),
    },
  } as unknown as FakeDb;
}

const members = [member("1", "member"), member("2", "admin")];
const owner = member("3", "owner");

describe("updateMemberRole", () => {
  it("lets the owner change the role of a member", async () => {
    const db = fakeDb([...members, owner]);

    await expect(
      updateMemberRole(
        { memberId: "member_1", role: "admin", userId: owner.userId },
        db,
      ),
    ).resolves.toEqual({ id: "member_1", role: "admin" });
  });

  it("refuses an admin", async () => {
    const db = fakeDb([...members, owner]);

    await expect(
      updateMemberRole(
        { memberId: "member_1", role: "admin", userId: "user_2" },
        db,
      ),
    ).rejects.toThrow(
      new ForbiddenError("Only the owner can change member roles."),
    );
    expect(db.member.update).not.toHaveBeenCalled();
  });

  it("keeps the role of the owner, who is the only one to manage the organization", async () => {
    const db = fakeDb([...members, owner]);

    await expect(
      updateMemberRole(
        { memberId: owner.id, role: "member", userId: owner.userId },
        db,
      ),
    ).rejects.toThrow(
      new ForbiddenError("The role of the owner cannot be changed."),
    );
    expect(db.member.update).not.toHaveBeenCalled();
  });

  it("reports an unknown member as not found", async () => {
    await expect(
      updateMemberRole(
        { memberId: "absent", role: "admin", userId: owner.userId },
        fakeDb([owner]),
      ),
    ).rejects.toThrow(new NotFoundError("Member not found."));
  });
});
