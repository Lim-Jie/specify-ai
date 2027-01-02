import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/inngest", () => ({ inngest: { send: vi.fn() } }));
vi.mock("@/server/storage/delete-assets", () => ({ deleteAssets: vi.fn() }));

const { deleteOrganizationContents } =
  await import("./delete-organization-contents");

type Args = Parameters<typeof deleteOrganizationContents>;

const removeProject = vi.fn();
const closeRequests = vi.fn().mockResolvedValue({ count: 0 });

function run({ isDefault = false, isPaying = false } = {}) {
  const db = {
    organization: {
      findUniqueOrThrow: async () => ({
        isDefault,
        projects: [{ id: "project_1" }, { id: "project_2" }],
      }),
    },
    subscription: {
      findFirst: async () => (isPaying ? { referenceId: "org_1" } : null),
    },
    testimonialRequest: { updateMany: closeRequests },
  };
  return deleteOrganizationContents(
    { organizationId: "org_1", userId: "user_1" },
    db as unknown as Args[1],
    removeProject,
  );
}

describe("deleteOrganizationContents", () => {
  beforeEach(() => {
    removeProject.mockClear();
    closeRequests.mockClear();
  });

  it("deletes each project by itself, which frees its files", async () => {
    await run();

    expect(removeProject.mock.calls.map(([input]) => input as unknown)).toEqual(
      [
        { projectId: "project_1", userId: "user_1" },
        { projectId: "project_2", userId: "user_1" },
      ],
    );
    expect(closeRequests).toHaveBeenCalledOnce();
  });

  it.each([
    [{ isDefault: true }, "The default organization cannot be deleted."],
    [{ isPaying: true }, "has a subscription that has not ended"],
  ])("deletes nothing when it refuses: %j", async (state, message) => {
    await expect(run(state)).rejects.toThrow(message);

    expect(removeProject).not.toHaveBeenCalled();
    expect(closeRequests).not.toHaveBeenCalled();
  });
});
