import {
  ACME_API_KEY,
  createAcmeLinearDouble,
} from "@/app/_domains/integration/_helpers/linear/linear-api-test-double";
import { NonRetriableError } from "inngest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MirroredIssueLink } from "../update-status";

vi.mock("@workspace/db", () => ({ prisma: {} }));

const { encryptToken } = await import("./token-crypto");
const { linearTrackerAdapter } = await import("./_linear-tracker-adapter");

type Db = NonNullable<Parameters<typeof linearTrackerAdapter>[0]>;

let linear: ReturnType<typeof createAcmeLinearDouble>;
let apiKey: string;
const updateLinks = vi.fn();

const db = {
  linearInstallation: {
    findUnique: async () => ({
      id: "installation_1",
      connectedWith: "api_key",
      healthState: "connected",
      accessToken: encryptToken(apiKey),
    }),
    updateMany: vi.fn(),
  },
  feedbackLinearIssueLink: {
    findUniqueOrThrow: async () => ({
      issueId: "issue_1",
      projectLinearLink: {
        id: "link_1",
        teamId: "team_web",
        defaultStateId: "todo",
        linearInstallation: { organizationId: "org_1" },
      },
    }),
  },
  projectLinearLink: { updateMany: updateLinks },
} as unknown as Db;

const link: MirroredIssueLink<"linear"> = {
  tracker: "linear",
  id: "issue_link_1",
  feedbackId: "feedback_1",
  feedbackStatus: "new",
  mirroredStatus: "new",
  issueState: { issueStateId: "todo", issueStateType: "unstarted" },
};

beforeEach(() => {
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  linear = createAcmeLinearDouble();
  vi.stubGlobal("fetch", linear.fetch);
  updateLinks.mockReset();
  apiKey = ACME_API_KEY;
  linear.issues.set("issue_1", {
    id: "issue_1",
    identifier: "WEB-1",
    url: "https://linear.app/acme/issue/WEB-1",
    title: "A comment",
    description: "",
    teamId: "team_web",
    stateId: "todo",
    trashed: null,
    updatedAt: new Date().toISOString(),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("linearTrackerAdapter with an API key", () => {
  it("moves the issue to the first column of the Status", async () => {
    const written = await linearTrackerAdapter(db).writeStatus(
      link,
      "in_progress",
    );

    expect(written).toEqual({
      state: { issueStateId: "progress", issueStateType: "started" },
    });
    expect(linear.issues.get("issue_1")?.stateId).toBe("progress");
  });

  it("reads a deleted issue as missing", async () => {
    linear.trashIssue("issue_1");

    await expect(linearTrackerAdapter(db).readIssue(link)).resolves.toBe(
      "missing",
    );
  });

  it("keeps a missing permission where the settings show it", async () => {
    apiKey = "lin_api_test_reader";
    linear.keys.set(apiKey, { ownerName: "Sam", permissions: ["read"] });

    await expect(
      linearTrackerAdapter(db).writeStatus(link, "resolved"),
    ).rejects.toThrow(NonRetriableError);

    expect(updateLinks).toHaveBeenCalledExactlyOnceWith({
      where: { id: "link_1" },
      data: { linkHealthIssue: "missing_permission" },
    });
  });
});
