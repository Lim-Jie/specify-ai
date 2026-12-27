const ALLOWED_SCREENSHOT_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;

type ScreenshotField =
  | { kind: "none" }
  | { kind: "file"; contentType: string; body: Buffer<ArrayBuffer> }
  | { kind: "refused"; error: string; status: 400 | 413 };

/**
 * One picture of a multipart submit, checked but not stored. A field that is
 * not a file, or a file that cannot be read, counts as none: the Feedback is
 * worth more than its picture.
 */
export async function readScreenshotField(
  formData: FormData,
  name: "screenshot" | "screenshotAfter",
): Promise<ScreenshotField> {
  const field = formData.get(name);
  if (field === null) return { kind: "none" };
  if (!(field instanceof File)) {
    console.warn(
      `[feedback] ${name} field is not a File, type:`,
      typeof field,
      "| value preview:",
      String(field).slice(0, 100),
    );
    return { kind: "none" };
  }

  if (!ALLOWED_SCREENSHOT_TYPES.includes(field.type)) {
    return {
      kind: "refused",
      error: "Invalid screenshot type. Allowed: PNG, JPEG, WebP",
      status: 400,
    };
  }

  try {
    const body = Buffer.from(await field.arrayBuffer());
    if (body.length > MAX_SCREENSHOT_BYTES) {
      console.warn(`[feedback] ${name} exceeds 5MB limit:`, body.length);
      return {
        kind: "refused",
        error: "Screenshot exceeds 5MB limit",
        status: 413,
      };
    }
    return { kind: "file", contentType: field.type, body };
  } catch (err) {
    console.error(`[feedback] ${name} could not be read:`, err);
    return { kind: "none" };
  }
}
