import { describe, expect, it } from "vitest";
import {
  FeedbackLinkUrlSchema,
  parseFeedbackLinkUrl,
} from "./feedback-link-item";

describe("parseFeedbackLinkUrl", () => {
  it("names the tool of an address", () => {
    expect(
      parseFeedbackLinkUrl("https://github.com/acme/web/pull/12"),
    ).toMatchObject({ provider: "github", key: "acme/web#12" });
    expect(
      parseFeedbackLinkUrl("https://acme.atlassian.net/browse/PAY-12"),
    ).toMatchObject({ provider: "jira", key: "acme.atlassian.net/pay-12" });
    expect(
      parseFeedbackLinkUrl("https://gitlab.com/acme/web/-/merge_requests/12"),
    ).toBeNull();
  });
});

describe("FeedbackLinkUrlSchema", () => {
  it("ignores the spaces around a pasted address", () => {
    expect(
      FeedbackLinkUrlSchema.parse(
        " https://acme.atlassian.net/browse/PAY-12\n",
      ),
    ).toBe("https://acme.atlassian.net/browse/PAY-12");
  });

  it.each([undefined, 12, "https://evil.test"])(
    "says what to enter instead of %j",
    (value) => {
      const { error } = FeedbackLinkUrlSchema.safeParse(value);
      expect(error?.issues[0]?.message).toBe(
        "Enter the address of a GitHub issue or pull request, such as https://github.com/acme/web/pull/12, or of a Jira issue, such as https://acme.atlassian.net/browse/PAY-12.",
      );
    },
  );
});
