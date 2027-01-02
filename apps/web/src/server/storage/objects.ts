import "server-only";

import { BadRequestError } from "@/server/errors/domain-errors";
import { createStorage } from "@/server/storage";
import { getStorageBucket } from "./config";
import { createLocalStorageUrl } from "./local-url";
import { isRecordingKey } from "./recording-key";
import { isPlainStorageKey } from "./storage-key";

// The bucket's address is built from the key, so every provider refuses the
// keys that local storage refuses.
function toStorageObject(key: string) {
  if (!isPlainStorageKey(key)) {
    throw new BadRequestError("Invalid storage path.");
  }
  return { bucket: getStorageBucket(), key };
}

export async function putStorageObject({
  key,
  body,
  contentType,
}: {
  key: string;
  body: Buffer<ArrayBuffer>;
  contentType: string;
}) {
  return createStorage().put({ ...toStorageObject(key), body, contentType });
}

export async function copyStorageObject({
  sourceKey,
  destinationKey,
}: {
  sourceKey: string;
  destinationKey: string;
}) {
  return createStorage().copy(
    toStorageObject(sourceKey),
    toStorageObject(destinationKey),
  );
}

export async function deleteStorageObject({ key }: { key: string }) {
  return createStorage().delete(toStorageObject(key));
}

export async function headStorageObject({ key }: { key: string }) {
  return createStorage().head(toStorageObject(key));
}

export async function getStorageObject({ key }: { key: string }) {
  return createStorage().get(toStorageObject(key));
}

export async function deleteStorageObjects(keys: string[]) {
  return createStorage().deleteMany(getStorageBucket(), keys);
}

export async function getStorageObjectUrl(
  { key }: { key: string },
  expiresIn = 3600,
) {
  const object = toStorageObject(key);
  // A Recording stored before may hold a secret in its page's address, which
  // the app hides as it serves the file. The bucket would hand it out whole.
  if (isRecordingKey(key)) {
    return createLocalStorageUrl({ ...object, method: "GET" }, expiresIn);
  }
  return createStorage().getSignedUrl(object, expiresIn);
}
