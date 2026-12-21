// @vitest-environment node
import { createSSRApp, defineComponent, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { init } from "@workspace/widget";
import { createSpecify } from "./create-specify.js";
import { useFeedback } from "./use-feedback.js";

vi.mock("@workspace/widget", () => ({ init: vi.fn() }));

afterEach(() => {
  vi.clearAllMocks();
});

describe("createSpecify on the server", () => {
  it("renders the children without initialising the Widget", async () => {
    const Probe = defineComponent(() => {
      const { isVisible, feedbackItems, showPins } = useFeedback();
      return () =>
        h(
          "p",
          `${isVisible.value}-${feedbackItems.value.length}-${showPins.value}`,
        );
    });
    const app = createSSRApp(Probe);
    app.use(
      createSpecify({
        projectId: "proj_1",
        apiOrigin: "https://specify.example.com",
      }),
    );

    const html = await renderToString(app);

    expect(html).toBe("<p>false-0-true</p>");
    expect(init).not.toHaveBeenCalled();
  });
});
