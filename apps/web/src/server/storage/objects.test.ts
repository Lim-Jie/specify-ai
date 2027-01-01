import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SIGNED_URL = "https://bucket.storage.test/signed?X-Amz-Signature=test";
const getSignedUrlDouble = vi.fn();
const reachStorage = vi.fn();
vi.mock("@/server/storage", () => ({
  createStorage: () => ({
    getSignedUrl: getSignedUrlDouble,
    put: reachStorage,
    copy: reachStorage,
    delete: reachStorage,
    head: reachStorage,
    get: reachStorage,
  }),
}));

const {
  copyStorageObject,
  deleteStorageObject,
  getStorageObject,
  getStorageObjectUrl,
  headStorageObject,
  putStorageObject,
} = await import("./objects");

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

describe("a key that a URL resolves to another object", () => {
  const key = "user-avatars/user_1/../../feedback-screenshots/shot.png";
  const plainKey = "testimonial-photos/request_1/1.png";

  it.each([
    ["a link", () => getStorageObjectUrl({ key })],
    ["a read", () => getStorageObject({ key })],
    ["a size check", () => headStorageObject({ key })],
    ["a deletion", () => deleteStorageObject({ key })],
    [
      "a write",
      () =>
        putStorageObject({
          key,
          body: Buffer.from("png"),
          contentType: "image/png",
        }),
    ],
    [
      "a copy from it",
      () => copyStorageObject({ sourceKey: key, destinationKey: plainKey }),
    ],
    [
      "a copy to it",
      () => copyStorageObject({ sourceKey: plainKey, destinationKey: key }),
    ],
  ])("is refused for %s", async (_name, reach) => {
    await expect(reach()).rejects.toThrow("Invalid storage path.");
    expect(getSignedUrlDouble).not.toHaveBeenCalled();
    expect(reachStorage).not.toHaveBeenCalled();
  });
});
