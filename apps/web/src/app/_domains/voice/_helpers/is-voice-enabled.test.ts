import { describe, expect, it } from "vitest";
import { isVoiceEnabled } from "./is-voice-enabled";

describe("isVoiceEnabled", () => {
  it.each([
    [{ enabled: true, voiceEnabled: true }, true],
    [{ enabled: true, voiceEnabled: false }, false],
    [{ enabled: false, voiceEnabled: true }, false],
    [null, false],
  ])("reads %j as %s", (config, expected) => {
    expect(isVoiceEnabled(config)).toBe(expected);
  });
});
