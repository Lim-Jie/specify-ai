import { beforeEach, describe, expect, it, vi } from "vitest";

const FEEDBACK_ID = "feedback_1";
const SIGNED_URL = "https://bucket.test/screenshots/before.png?signature=1";

const screenshotPrisma = { feedback: { findUnique: vi.fn() } };
const getSignedAssetUrlDouble = vi.fn();

vi.stubEnv("BETTER_AUTH_SECRET", "auth-secret");
vi.mock("@workspace/db", () => ({ prisma: screenshotPrisma }));
vi.mock("@/server/storage/get-signed-asset-url", () => ({
  getSignedAssetUrl: getSignedAssetUrlDouble,
}));

const { buildScreenshotLink } =
  await import("@/app/_domains/integration/_helpers/screenshot-link");
const { GET } = await import("./route");

function visit(link: string, feedbackId = FEEDBACK_ID) {
  return GET(new Request(link), {
    params: Promise.resolve({ id: feedbackId }),
  });
}

function linkOf(kind: "before" | "after", feedbackId = FEEDBACK_ID) {
  return buildScreenshotLink(feedbackId, kind, "https://app.test");
}

beforeEach(() => {
  vi.clearAllMocks();
  screenshotPrisma.feedback.findUnique.mockResolvedValue({
    screenshot: { key: "screenshots/before.png" },
    screenshotAfter: { key: "screenshots/after.png" },
  });
  getSignedAssetUrlDouble.mockResolvedValue(SIGNED_URL);
});

describe("GET /api/feedback/:id/screenshot", () => {
  it("redirects a signed link to a freshly signed URL of the stored file", async () => {
    const response = await visit(linkOf("before"));

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(SIGNED_URL);
    expect(response.headers.get("cache-control")).toBe("private, max-age=600");
    expect(getSignedAssetUrlDouble).toHaveBeenCalledWith(
      { key: "screenshots/before.png" },
      3600,
    );
  });

  it("serves the screenshot with the suggested changes for the after link", async () => {
    await visit(linkOf("after"));

    expect(getSignedAssetUrlDouble).toHaveBeenCalledWith(
      { key: "screenshots/after.png" },
      3600,
    );
  });

  it.each([
    [
      "no token",
      `https://app.test/api/feedback/${FEEDBACK_ID}/screenshot?kind=before`,
    ],
    [
      "a guessed token",
      `https://app.test/api/feedback/${FEEDBACK_ID}/screenshot?kind=before&token=${"a".repeat(43)}`,
    ],
    ["the token of another Feedback", linkOf("before", "feedback_2")],
    [
      "the token of the other screenshot",
      linkOf("after").replace("kind=after", "kind=before"),
    ],
  ])(
    "answers 404 to a link with %s, without reading the file",
    async (_, link) => {
      const response = await visit(link);

      expect(response.status).toBe(404);
      expect(getSignedAssetUrlDouble).not.toHaveBeenCalled();
    },
  );

  it("answers 404 once the Feedback is deleted", async () => {
    screenshotPrisma.feedback.findUnique.mockResolvedValue(null);

    const response = await visit(linkOf("before"));

    expect(response.status).toBe(404);
  });

  it("answers 404 once that screenshot is removed", async () => {
    screenshotPrisma.feedback.findUnique.mockResolvedValue({
      screenshot: null,
      screenshotAfter: null,
    });

    const response = await visit(linkOf("before"));

    expect(response.status).toBe(404);
  });
});
