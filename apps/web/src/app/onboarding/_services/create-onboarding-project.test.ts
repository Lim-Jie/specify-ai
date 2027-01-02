import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { createOnboardingProject } from "./create-onboarding-project";
import { findOnboardingProject } from "./find-onboarding-project";

type Db = NonNullable<Parameters<typeof createOnboardingProject>[1]>;

const LEFT_PROJECT = { id: "p_1", name: "Acme", publicId: "proj_acme" };

function fakeDb({ project }: { project: typeof LEFT_PROJECT | null }) {
  const db = {
    member: { findFirst: vi.fn().mockResolvedValue({ organizationId: "o_1" }) },
    project: {
      findFirst: vi.fn().mockResolvedValue(project),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ ...LEFT_PROJECT, id: "p_2" }),
    },
  };
  return { db: db as unknown as Db, project: db.project };
}

const input = { userId: "u_1", name: "Acme", siteUrl: "https://acme.com" };

describe("a set-up that was left before its end", () => {
  it("is found by the Project of the User's own Organization", async () => {
    const { db, project } = fakeDb({ project: LEFT_PROJECT });
    await expect(findOnboardingProject({ userId: "u_1" }, db)).resolves.toBe(
      LEFT_PROJECT,
    );
    expect(project.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organization: { members: { some: { userId: "u_1", role: "owner" } } },
        },
      }),
    );
  });

  it("keeps its Project instead of creating a second one", async () => {
    const { db, project } = fakeDb({ project: LEFT_PROJECT });
    const result = await createOnboardingProject(input, db);
    expect(result.publicId).toBe("proj_acme");
    expect(project.create).not.toHaveBeenCalled();
  });
});

it("creates the Project of a first set-up", async () => {
  const { db, project } = fakeDb({ project: null });
  const result = await createOnboardingProject(input, db);
  expect(result.id).toBe("p_2");
  expect(project.create).toHaveBeenCalledOnce();
});
