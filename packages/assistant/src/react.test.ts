import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { init } from "./index.js";
import type { SpecifyOptions } from "./options.js";
import { Specify } from "./react.js";

// The plain `init` the component wraps, faked as each framework Embed fakes
// the Widget's.
vi.mock("./index.js", () => ({ init: vi.fn() }));

const initMock = vi.mocked(init);
const destroy = vi.fn();
const OPTIONS = { projectId: "proj_1", apiOrigin: "https://hub.test" };
let root: Root | null = null;

function render(props: SpecifyOptions) {
  act(() => {
    root ??= createRoot(document.createElement("div"));
    root.render(createElement(Specify, props));
  });
}

/** What the Widget would send at a comment made now. */
function readCustomMetadata() {
  const option = initMock.mock.lastCall?.[0].customMetadata;
  return typeof option === "function" ? option() : option;
}

beforeEach(() => {
  // Tells React the updates are wrapped in `act`.
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  initMock.mockReturnValue({ destroy });
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  vi.clearAllMocks();
});

describe("Specify", () => {
  it("hands every option to init", () => {
    const options = {
      ...OPTIONS,
      position: "top-left",
      color: "#ff0000",
      captureDiagnostics: false,
      captureRecording: false,
      captureScreenshot: false,
      narratedRecording: false,
    } as const;

    render(options);

    expect(initMock).toHaveBeenCalledTimes(1);
    expect(initMock).toHaveBeenCalledWith({
      ...options,
      customMetadata: expect.any(Function),
    });
  });

  it("sends what the latest render's function returns, without starting over", () => {
    render({ ...OPTIONS, customMetadata: () => ({ userId: null }) });
    render({ ...OPTIONS, customMetadata: () => ({ userId: "user_42" }) });

    expect(initMock).toHaveBeenCalledTimes(1);
    expect(destroy).not.toHaveBeenCalled();
    expect(readCustomMetadata()).toEqual({ userId: "user_42" });
  });

  it("sends the latest render's object, without starting over", () => {
    render({ ...OPTIONS, customMetadata: { release: "1.0" } });
    render({ ...OPTIONS, customMetadata: { release: "1.1" } });

    expect(initMock).toHaveBeenCalledTimes(1);
    expect(readCustomMetadata()).toEqual({ release: "1.1" });
  });

  it("sends no keys when there is no custom metadata", () => {
    render(OPTIONS);

    expect(readCustomMetadata()).toEqual({});
  });

  it.each([
    "captureDiagnostics",
    "captureRecording",
    "captureScreenshot",
    "narratedRecording",
  ])("starts over when %s changes", (name) => {
    render({ ...OPTIONS, [name]: true });
    render({ ...OPTIONS, [name]: false });

    expect(initMock).toHaveBeenCalledTimes(2);
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(initMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ [name]: false }),
    );
  });
});
