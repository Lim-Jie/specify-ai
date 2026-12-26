// @vitest-environment jsdom
import { expect, it } from "vitest";

import { createScriptLoader } from "./script-loader.js";

it("names the site alone in its request for the file", () => {
  void createScriptLoader("https://hub.test/voice.js", "", "SpecifyVoice")();
  const script = document.querySelector<HTMLScriptElement>("script");
  expect(script?.src).toBe("https://hub.test/voice.js");
  expect(script?.referrerPolicy).toBe("strict-origin");
});
