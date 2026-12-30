import { describe, expect, it } from "vitest";
import {
  classifySlackError,
  describeSlackError,
  readSlackErrorCode,
} from "./describe-slack-error";

describe("classifySlackError", () => {
  it.each([
    "account_inactive",
    "invalid_auth",
    "token_expired",
    "token_revoked",
  ])("takes %s for a connection that is lost", (code) => {
    expect(classifySlackError(code)).toBe("connection");
  });

  it.each(["channel_not_found", "is_archived", "not_in_channel"])(
    "takes %s for a channel that cannot be used",
    (code) => {
      expect(classifySlackError(code)).toBe("channel");
    },
  );

  it.each(["ratelimited", "internal_error", "invalid_blocks", "toString"])(
    "expects %s to pass",
    (code) => {
      expect(classifySlackError(code)).toBeNull();
    },
  );
});

describe("describeSlackError", () => {
  it("says that Slack did not answer", () => {
    expect(describeSlackError(null)).toContain("could not reach Slack");
  });

  it("says how long to wait", () => {
    expect(describeSlackError("ratelimited", 30)).toContain("30 seconds");
  });

  it("names an error it does not know", () => {
    expect(describeSlackError("fatal_error")).toContain("fatal_error");
  });
});

describe("readSlackErrorCode", () => {
  it.each(["is_archived", "Slack chat.postMessage failed: is_archived"])(
    "reads the code in %j",
    (healthIssue) => {
      expect(readSlackErrorCode(healthIssue)).toBe("is_archived");
    },
  );
});
