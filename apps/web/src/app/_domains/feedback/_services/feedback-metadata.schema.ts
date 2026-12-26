import { z } from "zod";

// The Widget records a few KB about the element of a comment: its selectors,
// its label, its component path and where the Pin goes.
export const FEEDBACK_METADATA_MAX_BYTES = 64 * 1024;

// The database client reads JSON of up to about 125 levels.
const METADATA_MAX_DEPTH = 100;

/** For new Feedback only: a stored row is read as it is. */
export const FeedbackMetadataSchema = z
  .record(z.string(), z.any())
  .refine((metadata) => isWithinDepth(metadata, METADATA_MAX_DEPTH), {
    message: "The metadata is nested more than 100 levels deep.",
    abort: true,
  })
  .refine(
    (metadata) =>
      Buffer.byteLength(JSON.stringify(metadata)) <=
      FEEDBACK_METADATA_MAX_BYTES,
    { message: "The metadata exceeds its limit of 64 KB." },
  );

function isWithinDepth(value: unknown, levels: number): boolean {
  if (typeof value !== "object" || value === null) return true;
  return (
    levels > 0 &&
    Object.values(value).every((item) => isWithinDepth(item, levels - 1))
  );
}
