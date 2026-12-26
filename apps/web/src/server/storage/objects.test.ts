import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SIGNED_URL = "https://bucket.storage.test/signed?X-Amz-Signature=test";
const getSignedUrlDouble = vi.fn();
vi.mock("@/server/storage", () => ({
  createStorage: () => ({ getSignedUrl: getSignedUrlDouble }),
}));

const { getStorageObjectUrl } = await import("./objects");

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", "secret_objects");
  vi.stubEnv("BETTER_AUTH_URL", "https://app.test");
  vi.stubEnv("STORAGE_BUCKET_NAME", "uploads-test");
  vi.stubEnv("STORAGE_PROVIDER", "r2");
  getSignedUrlDouble.mockResolvedValue(SIGNED_URL);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("getStorageObjectUrl", () => {
  it("links to the bucket for a Screenshot", async () => {
    const key = "feedback-screenshots/project_1/shot.png";

    await expect(getStorageObjectUrl({ key }, 60)).resolves.toBe(SIGNED_URL);
    expect(getSignedUrlDouble).toHaveBeenCalledWith(
      { bucket: "uploads-test", key },
      60,
    );
  });

  it("never links to the stored file of a Recording, which may hold a secret", async () => {
    const url = new URL(
      await getStorageObjectUrl({
        key: "feedback-recordings/project_1/recording.gz",
      }),
    );

    expect(url.origin).toBe("https://app.test");
    expect(url.pathname).toBe(
      "/api/storage/uploads-test/feedback-recordings/project_1/recording.gz",
    );
    expect(url.searchParams.get("token")).toBeTruthy();
    expect(getSignedUrlDouble).not.toHaveBeenCalled();
  });
});
