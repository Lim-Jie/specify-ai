import { MAX_RPC_PAYLOAD_BYTES } from "@workspace/voice-protocol";
import type { SuggestedChange } from "@workspace/voice-protocol";
import { afterEach, describe, expect, it } from "vitest";

import { briefChanges } from "./brief-changes.js";

const CHANGE: SuggestedChange = {
  kind: "style",
  selector: "a.button",
  label: 'link "Shop"',
  property: "color",
  before: "#000000",
  after: "#1F3D2B",
};

afterEach(() => window.history.replaceState(null, "", "/"));

describe("briefChanges", () => {
  it("cuts no secret of the page's address in half", () => {
    window.history.replaceState(null, "", "/invite?token=9b1deb4d3b7d");
    const before = `${"x".repeat(292)} 9b1deb4d3b7d`;
    const [change] = briefChanges([{ ...CHANGE, before }]);
    expect(change?.before).not.toContain("9b1d");
  });

  it("keeps short ones as they are", () => {
    expect(briefChanges([CHANGE])).toEqual([CHANGE]);
    expect(briefChanges([])).toEqual([]);
  });

  it("fits as many as there may be into one call", () => {
    const long = "é".repeat(4000);
    const many = Array.from({ length: 40 }, () => ({
      ...CHANGE,
      selector: long,
      label: long,
      before: long,
      after: long,
    }));
    const bytes = new TextEncoder().encode(
      JSON.stringify({ changes: briefChanges(many) }),
    ).byteLength;
    expect(bytes).toBeLessThan(MAX_RPC_PAYLOAD_BYTES);
  });
});
