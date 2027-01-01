import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { linkRepo } from "./link-repo";

type FakeDb = NonNullable<Parameters<typeof linkRepo>[1]>;

function fakeDb(
  project: { organizationId: string } | null,
  membership: { id: string } | null,
  installation: { id: string } | null = null,
  upsert = vi.fn().mockResolvedValue({ id: "link_1" }),
  linked: { repoId: number } | null = null,
) {
  return {
    project: { findUnique: vi.fn().mockResolvedValue(project) },
    member: { findFirst: vi.fn().mockResolvedValue(membership) },
    gitHubInstallation: { findFirst: vi.fn().mockResolvedValue(installation) },
    projectGitHubLink: {
      findUnique: vi.fn().mockResolvedValue(linked),
      upsert,
    },
  } as unknown as FakeDb;
}

const project = { organizationId: "org_1" };
const member = { id: "member_1" };

const input = {
  projectId: "project_1",
  repoId: 42,
  repoOwner: "acme",
  repoName: "widget",
  repoFullName: "acme/widget",
  autoCreateIssues: true,
  defaultLabels: ["specify"],
  userId: "user_1",
};

describe("linkRepo", () => {
  it("reports an unknown project as not found", async () => {
    await expect(linkRepo(input, fakeDb(null, null))).rejects.toThrow(
      new NotFoundError("Project not found."),
    );
  });

  it("refuses a caller who is not an owner or an admin", async () => {
    await expect(linkRepo(input, fakeDb(project, null))).rejects.toThrow(
      new ForbiddenError("Only owners and admins can link repositories."),
    );
  });

  it("refuses an organization with no GitHub installation", async () => {
    await expect(linkRepo(input, fakeDb(project, member))).rejects.toThrow(
      new BadRequestError(
        "No GitHub installation found. Connect GitHub first.",
      ),
    );
  });

  it("upserts the link against the organization's installation", async () => {
    const upsert = vi.fn().mockResolvedValue({ id: "link_1" });
    const db = fakeDb(project, member, { id: "installation_1" }, upsert);

    await expect(linkRepo(input, db)).resolves.toEqual({ id: "link_1" });
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { projectId: "project_1" },
        create: expect.objectContaining({
          gitHubInstallationId: "installation_1",
          repoFullName: "acme/widget",
        }),
      }),
    );
  });

  it("refuses another repository while one is linked", async () => {
    const upsert = vi.fn();
    const installation = { id: "installation_1" };
    const db = fakeDb(project, member, installation, upsert, { repoId: 7 });

    await expect(linkRepo(input, db)).rejects.toThrow(
      new ConflictError(
        "This project is already linked to another repository. Unlink it to choose another one.",
      ),
    );
    expect(upsert).not.toHaveBeenCalled();
  });

  it("links the same repository again", async () => {
    const installation = { id: "installation_1" };
    const db = fakeDb(project, member, installation, undefined, { repoId: 42 });

    await expect(linkRepo(input, db)).resolves.toEqual({ id: "link_1" });
  });
});
