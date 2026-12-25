import { describe, expect, it } from "vitest";
import { FEEDBACK_COMMENT_MAX_LENGTH } from "../_helpers/feedback-comment-limits";
import { CreateFeedbackCommentBodySchema } from "./create-feedback-comment.schema";

describe("CreateFeedbackCommentBodySchema", () => {
  it("trims the comment", () => {
    expect(
      CreateFeedbackCommentBodySchema.parse({ body: "  Done.  " }),
    ).toEqual({ body: "Done." });
  });

  it("refuses an empty comment", () => {
    expect(
      CreateFeedbackCommentBodySchema.safeParse({ body: "   " }).success,
    ).toBe(false);
  });

  it("takes a comment of the limit and refuses one past it", () => {
    const atLimit = "a".repeat(FEEDBACK_COMMENT_MAX_LENGTH);
    expect(
      CreateFeedbackCommentBodySchema.safeParse({ body: atLimit }).success,
    ).toBe(true);
    expect(
      CreateFeedbackCommentBodySchema.safeParse({ body: `${atLimit}a` })
        .success,
    ).toBe(false);
  });
});
