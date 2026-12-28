import { describe, expect, it } from "vitest";
import { UpdateFeedbackTextSchema } from "./update-feedback-text.schema";

function check(text: {
  title: string;
  description?: string;
  previousText?: string;
}) {
  const result = UpdateFeedbackTextSchema.safeParse({
    feedbackId: "feedback_1",
    previousText: "",
    description: "",
    ...text,
  });
  return result.success
    ? { title: result.data.title, description: result.data.description }
    : result.error.issues.map((issue) => issue.path.join("."));
}

describe("UpdateFeedbackTextSchema", () => {
  it("trims the title and the description", () => {
    expect(
      check({ title: "  Darker footer ", description: "\nWhy.\n" }),
    ).toEqual({ title: "Darker footer", description: "Why." });
  });

  it("needs a title of one line", () => {
    expect(check({ title: "  " })).toEqual(["title"]);
    expect(check({ title: "Darker footer\nLighter header" })).toEqual([
      "title",
    ]);
  });

  it("refuses a title that would be shown cut", () => {
    const title = "Make the footer darker. It fades out now.";
    expect(check({ title })).toEqual(["title"]);
    expect(check({ title, description: "Why." })).toEqual({
      title,
      description: "Why.",
    });
  });

  it("takes 5000 characters in all and no more", () => {
    expect(check({ title: "a".repeat(5000) })).toEqual({
      title: "a".repeat(5000),
      description: "",
    });
    expect(
      check({ title: "a".repeat(1000), description: "b".repeat(4000) }),
    ).toEqual(["description"]);
  });

  it("lets a text that is longer already keep its length", () => {
    const text = { title: "a".repeat(1000), description: "b".repeat(5000) };
    const previousText = "c".repeat(6001);

    expect(check({ ...text, previousText })).toEqual(text);
    expect(check({ ...text, previousText: "c".repeat(6000) })).toEqual([
      "description",
    ]);
  });
});
