import { z } from "zod";

// The Widget records a few KB about the element of a comment: its selectors,
// its label, its component path and where the Pin goes.
export const FEEDBACK_METADATA_MAX_BYTES = 64 * 1024;

/** For new Feedback only: a stored row is read as it is. */
export const FeedbackMetadataSchema = z
  .record(z.string(), z.any())
  .refine(
    (metadata) =>
      Buffer.byteLength(JSON.stringify(metadata)) <=
      FEEDBACK_METADATA_MAX_BYTES,
    { message: "The metadata exceeds its size limit." },
  );
