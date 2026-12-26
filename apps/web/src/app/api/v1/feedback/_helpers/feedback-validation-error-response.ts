import { z } from "zod";

// A list of many wrong entries has an issue for each: the first ones already
// say what is wrong.
const ISSUES_MAX = 100;

/** The 422 of a new Feedback whose `data` its schema refused. */
export function feedbackValidationErrorResponse(error: z.ZodError) {
  const shown = new z.ZodError(error.issues.slice(0, ISSUES_MAX));
  return Response.json(
    { error: "Validation failed", details: z.flattenError(shown) },
    { status: 422 },
  );
}
