import { describe, expect, it } from "vitest";
import { readSlackChannelId } from "./read-slack-channel-id";

describe("readSlackChannelId", () => {
  it.each([
    "C012AB3CD",
    " C012AB3CD ",
    "https://acme.slack.com/archives/C012AB3CD",
    "https://acme.slack.com/archives/C012AB3CD/p1798600000000100",
    "https://acme.enterprise.slack.com/archives/C012AB3CD",
    "https://app.slack.com/client/T012AB3CD/C012AB3CD",
  ])("finds the channel in %j", (input) => {
    expect(readSlackChannelId(input)).toBe("C012AB3CD");
  });

  it.each([
    "",
    "#general",
    "general",
    "D012AB3CD",
    "https://acme.slack.com/archives/D012AB3CD",
    "https://acme.slack.com/team/U012AB3CD",
    "https://example.com/archives/C012AB3CD",
    "https://slack.com.example.com/archives/C012AB3CD",
  ])("finds no channel in %j", (input) => {
    expect(readSlackChannelId(input)).toBeNull();
  });
});
