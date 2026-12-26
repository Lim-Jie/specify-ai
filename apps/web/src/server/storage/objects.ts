import "server-only";

import { createStorage } from "@/server/storage";
import { getStorageBucket } from "./config";
import { createLocalStorageUrl } from "./local-url";

export async function putStorageObject({
  key,
  body,
  contentType,
}: {
  key: string;
  body: Buffer<ArrayBuffer>;
  contentType: string;
}) {
  return createStorage().put({
    bucket: getStorageBucket(),
    key,
    body,
    contentType,
  });
}

export async function copyStorageObject({
  sourceKey,
  destinationKey,
}: {
  sourceKey: string;
  destinationKey: string;
}) {
  const bucket = getStorageBucket();
  return createStorage().copy(
    { bucket, key: sourceKey },
    { bucket, key: destinationKey },
  );
}

export async function deleteStorageObject({ key }: { key: string }) {
  return createStorage().delete({ bucket: getStorageBucket(), key });
}

export async function headStorageObject({ key }: { key: string }) {
  return createStorage().head({ bucket: getStorageBucket(), key });
}

export async function getStorageObject({ key }: { key: string }) {
  return createStorage().get({ bucket: getStorageBucket(), key });
}

export async function deleteStorageObjects(keys: string[]) {
  return createStorage().deleteMany(getStorageBucket(), keys);
}

export function isRecordingKey(key: string) {
  return key.startsWith("feedback-recordings/");
}

export async function getStorageObjectUrl(
  { key }: { key: string },
  expiresIn = 3600,
) {
  const object = { bucket: getStorageBucket(), key };
  // A Recording stored before may hold a secret in its page's address, which
  // the app hides as it serves the file. The bucket would hand it out whole.
  if (isRecordingKey(key)) {
    return createLocalStorageUrl({ ...object, method: "GET" }, expiresIn);
  }
  return createStorage().getSignedUrl(object, expiresIn);
}
