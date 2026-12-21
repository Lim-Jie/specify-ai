// @vitest-environment node
import { render } from "svelte/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { init } from "@workspace/widget";
import Root from "./test-components/Root.svelte";

vi.mock("@workspace/widget", () => ({ init: vi.fn() }));

afterEach(() => {
  vi.clearAllMocks();
});

describe("initSpecify on the server", () => {
  it("renders the children without initialising the Widget", () => {
    const { body } = render(Root, {
      props: {
        options: {
          projectId: "proj_1",
          apiOrigin: "https://specify.example.com",
        },
      },
    });

    expect(body).toContain("<p>false-0-true</p>");
    expect(init).not.toHaveBeenCalled();
  });
});
