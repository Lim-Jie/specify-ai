import { describe, expect, it } from "vitest";

import { readScriptOptions } from "./script-options.js";

function scriptTag(attributes: Record<string, string>) {
  const script = document.createElement("script");
  script.src = "https://hub.test/specify.js";
  for (const [name, value] of Object.entries(attributes)) {
    script.setAttribute(name, value);
  }
  return script;
}

describe("readScriptOptions", () => {
  it("reads the project, the dashboard, the position and the colour", () => {
    const options = readScriptOptions(
      scriptTag({
        "data-project-id": "proj_1",
        "data-api-origin": "https://dashboard.test",
        "data-position": "top-left",
        "data-color": "#ff0000",
      }),
    );

    expect(options).toMatchObject({
      projectId: "proj_1",
      apiOrigin: "https://dashboard.test",
      position: "top-left",
      color: "#ff0000",
    });
  });

  it("takes the dashboard the file was loaded from", () => {
    const options = readScriptOptions(scriptTag({ "data-project-id": "p" }));

    expect(options.apiOrigin).toBe("https://hub.test");
  });

  it("leaves every switch to its default when the tag does not name it", () => {
    const options = readScriptOptions(scriptTag({ "data-project-id": "p" }));

    expect(options).toMatchObject({
      captureDiagnostics: undefined,
      captureRecording: undefined,
      captureScreenshot: undefined,
      narratedRecording: undefined,
    });
  });

  it("turns a switch off only when it reads false", () => {
    const options = readScriptOptions(
      scriptTag({
        "data-project-id": "p",
        "data-capture-recording": " false ",
        "data-capture-diagnostics": "false",
        "data-capture-screenshot": "",
        "data-narrated-recording": "true",
      }),
    );

    expect(options).toMatchObject({
      captureRecording: false,
      captureDiagnostics: false,
      captureScreenshot: true,
      narratedRecording: true,
    });
  });
});
