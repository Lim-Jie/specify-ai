import { describe, expect, it } from "vitest";
import { buildFeedbackBlocks, statusBadge } from "./build-feedback-blocks";

describe("statusBadge", () => {
  it.each([
    { status: "approved", badge: "👍 Approved" },
    { status: "partially_approved", badge: "🌓 Partially approved" },
    { status: "rejected", badge: "🚫 Rejected" },
  ] as const)("names a Feedback $status", ({ status, badge }) => {
    expect(statusBadge(status, "human")).toBe(badge);
  });
});

describe("buildFeedbackBlocks", () => {
  it("opens the message with the ticket ID", () => {
    const { blocks } = buildFeedbackBlocks({
      feedback: {
        ticketId: "ACM-12",
        reviewerName: "Ada",
        comment: "The menu flickers",
        pageUrl: null,
        browserName: null,
        os: null,
      },
      status: "new",
      actor: "human",
      dashboardUrl: "https://app.example.com/inbox?feedback=fb_1",
      screenshotUrl: null,
    });

    expect(blocks[0]).toMatchObject({
      text: { text: "*ACM-12* · *Ada*\nThe menu flickers" },
    });
  });

  it("names a narrated Recording whose note is empty", () => {
    const { blocks, text } = buildFeedbackBlocks({
      feedback: {
        reviewerName: "Ada",
        comment: "",
        recordingDurationMs: 108_000,
        pageUrl: "https://example.com/settings",
        browserName: "Chrome",
        os: "macOS",
      },
      status: "new",
      actor: "human",
      dashboardUrl: "https://app.example.com/inbox?feedback=fb_1",
      screenshotUrl: null,
    });

    expect(text).toBe("New feedback from Ada: Narrated recording, 1 min 48 s");
    expect(blocks[0]).toMatchObject({
      text: { text: "*Ada*\nNarrated recording, 1 min 48 s" },
    });
  });

  it("never puts Custom metadata in the announcement", () => {
    // A full Feedback row, as a caller could hand over, carrying Custom metadata.
    const feedback = {
      reviewerName: "Ada",
      comment: "The save button does nothing",
      pageUrl: "https://example.com/settings",
      browserName: "Chrome",
      os: "macOS",
      customMetadata: { userKey: "user-42-secret", tenantKey: "acme-tenant" },
    };

    const { blocks, text } = buildFeedbackBlocks({
      feedback,
      status: "new",
      actor: "human",
      dashboardUrl: "https://app.example.com/inbox?feedback=fb_1",
      screenshotUrl: null,
    });

    const announcement = JSON.stringify({ blocks, text });
    for (const fragment of [
      "userKey",
      "user-42-secret",
      "tenantKey",
      "acme-tenant",
      "Custom metadata",
    ]) {
      expect(announcement).not.toContain(fragment);
    }
  });

  it("leaves the page link out when the Feedback has no page URL", () => {
    const { blocks } = buildFeedbackBlocks({
      feedback: {
        reviewerName: "Ada",
        comment: "The cut at 0:42 is too abrupt",
        pageUrl: null,
        browserName: "Chrome",
        os: "macOS",
      },
      status: "new",
      actor: "human",
      dashboardUrl: "https://app.example.com/inbox?feedback=fb_1",
      screenshotUrl: null,
    });

    expect(blocks.filter((block) => block.type === "context")).toEqual([
      {
        type: "context",
        elements: [{ type: "mrkdwn", text: "Chrome · macOS" }],
      },
    ]);
  });

  it("leaves the context block out when there is nothing to put in it", () => {
    const { blocks } = buildFeedbackBlocks({
      feedback: {
        reviewerName: "Ada",
        comment: "The cut at 0:42 is too abrupt",
        pageUrl: null,
        browserName: null,
        os: null,
      },
      status: "new",
      actor: "human",
      dashboardUrl: "https://app.example.com/inbox?feedback=fb_1",
      screenshotUrl: null,
    });

    expect(blocks.some((block) => block.type === "context")).toBe(false);
  });

  describe("video Feedback", () => {
    const videoFeedback = {
      reviewerName: "Curious Otter",
      comment: "The logo jumps when the menu opens",
      pageUrl: null,
      browserName: "Chrome",
      os: "macOS",
      videoId: "vid_1",
      videoTitle: "Homepage walkthrough v1",
      startMs: 12_340,
      endMs: null as number | null,
      frameX: null as number | null,
      frameY: null as number | null,
      frameWidth: null as number | null,
      frameHeight: null as number | null,
    };
    const dashboardUrl = "https://app.example.com/videos/vid_1?feedbackId=fb_1";

    function build(overrides: Partial<typeof videoFeedback> = {}) {
      return buildFeedbackBlocks({
        feedback: { ...videoFeedback, ...overrides },
        status: "new",
        actor: "human",
        dashboardUrl,
        screenshotUrl: "https://cdn.example.com/frame.jpg?sig=1",
      }).blocks;
    }

    function sourceLine(blocks: Record<string, unknown>[]) {
      const context = blocks.find((block) => block.type === "context");
      return (context?.elements as { text: string }[])[0]?.text;
    }

    it("names the Video, the instant and the point on the frame", () => {
      expect(sourceLine(build({ frameX: 0.42, frameY: 0.61 }))).toBe(
        "Homepage walkthrough v1 · At 0:12.340 · Point at 42%, 61%",
      );
    });

    it("names the range and the area on the frame", () => {
      expect(
        sourceLine(
          build({
            startMs: 41_000,
            endMs: 47_500,
            frameX: 0.1,
            frameY: 0.2,
            frameWidth: 0.45,
            frameHeight: 0.5,
          }),
        ),
      ).toBe(
        "Homepage walkthrough v1 · From 0:41.000 to 0:47.500 · Area from (10%, 20%) to (55%, 70%)",
      );
    });

    it("names only the Video and the time when nothing is marked on the frame", () => {
      expect(sourceLine(build())).toBe("Homepage walkthrough v1 · At 0:12.340");
    });

    it("shows the captured frame and opens the Video page", () => {
      const blocks = build();

      expect(blocks).toContainEqual({
        type: "image",
        image_url: "https://cdn.example.com/frame.jpg?sig=1",
        alt_text: "Video frame",
      });
      expect(blocks.at(-1)).toEqual({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `<${dashboardUrl}|Open in Specify>`,
        },
        accessory: {
          type: "button",
          text: { type: "plain_text", text: "Open in Specify" },
          url: dashboardUrl,
        },
      });
    });

    it("keeps the environment after the source line", () => {
      const context = build().find((block) => block.type === "context");
      expect(context?.elements).toEqual([
        { type: "mrkdwn", text: "Homepage walkthrough v1 · At 0:12.340" },
        { type: "mrkdwn", text: "Chrome · macOS" },
      ]);
    });
  });

  it("renders a page Feedback with its page link and screenshot", () => {
    const { blocks } = buildFeedbackBlocks({
      feedback: {
        reviewerName: "Ada",
        comment: "The save button does nothing",
        pageUrl: "https://example.com/settings",
        browserName: "Chrome",
        os: "macOS",
      },
      status: "new",
      actor: "human",
      dashboardUrl: "https://app.example.com/inbox?feedbackId=fb_1",
      screenshotUrl: "https://cdn.example.com/shot.png",
    });

    expect(blocks).toEqual([
      {
        type: "section",
        text: { type: "mrkdwn", text: "*Ada*\nThe save button does nothing" },
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: "<https://example.com/settings|https://example.com/settings>",
          },
          { type: "mrkdwn", text: "Chrome · macOS" },
        ],
      },
      {
        type: "image",
        image_url: "https://cdn.example.com/shot.png",
        alt_text: "Feedback screenshot",
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: "*Status:* 🆕 New" },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "<https://app.example.com/inbox?feedbackId=fb_1|Open in Specify>",
        },
        accessory: {
          type: "button",
          text: { type: "plain_text", text: "Open in Specify" },
          url: "https://app.example.com/inbox?feedbackId=fb_1",
        },
      },
    ]);
  });

  describe("page Feedback with a Recording", () => {
    const feedback = {
      reviewerName: "Ada",
      comment: "The save button does nothing",
      pageUrl: "https://example.com/settings",
      browserName: "Chrome",
      os: "macOS",
    };
    const dashboardUrl = "https://app.example.com/inbox?feedbackId=fb_1";
    const playerUrl =
      "https://app.example.com/inbox?feedbackId=fb_1&player=true";

    function build(link: string | null) {
      return buildFeedbackBlocks({
        feedback,
        status: "new",
        actor: "human",
        dashboardUrl,
        playerUrl: link,
        screenshotUrl: null,
      });
    }

    it("puts Play recording beside Open in Specify", () => {
      expect(build(playerUrl).blocks.at(-1)).toEqual({
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Open in Specify" },
            url: dashboardUrl,
          },
          {
            type: "button",
            text: { type: "plain_text", text: "Play recording" },
            url: playerUrl,
          },
        ],
      });
    });

    it("says nothing else about the Recording and keeps the fallback text", () => {
      const withRecording = build(playerUrl);
      const without = build(null);

      expect(withRecording.text).toBe(without.text);
      expect(withRecording.blocks.slice(0, -1)).toEqual(
        without.blocks.slice(0, -1),
      );
      const announcement = JSON.stringify(withRecording).toLowerCase();
      for (const fragment of ["timeline", "diagnostic", "duration"]) {
        expect(announcement).not.toContain(fragment);
      }
    });

    it("keeps today's single button without a player link", () => {
      expect(build(null).blocks.at(-1)).toEqual({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `<${dashboardUrl}|Open in Specify>`,
        },
        accessory: {
          type: "button",
          text: { type: "plain_text", text: "Open in Specify" },
          url: dashboardUrl,
        },
      });
    });
  });

  describe("page Feedback with a narrated Recording", () => {
    const narrated = {
      reviewerName: "Ada",
      comment: "",
      recordingForm: "narrated",
      recordingDurationMs: 108_000 as number | null,
      firstSentence: null as string | null,
      pageUrl: "https://example.com/settings",
      browserName: "Chrome",
      os: "macOS",
    };
    const dashboardUrl = "https://app.example.com/inbox?feedbackId=fb_1";
    const playerUrl =
      "https://app.example.com/inbox?feedbackId=fb_1&player=true";

    function build(
      overrides: Partial<typeof narrated> = {},
      link: string | null = playerUrl,
    ) {
      return buildFeedbackBlocks({
        feedback: { ...narrated, ...overrides },
        status: "new",
        actor: "human",
        dashboardUrl,
        playerUrl: link,
        screenshotUrl: null,
      });
    }

    function contextTexts(blocks: Record<string, unknown>[]) {
      const context = blocks.find((block) => block.type === "context") as
        | { elements: { text: string }[] }
        | undefined;
      return context?.elements.map((element) => element.text) ?? [];
    }

    it("is titled by the note as written when there is one", () => {
      const { blocks, text } = build({
        comment: "Checkout fails",
        firstSentence: "So when I click pay nothing happens.",
      });

      expect(text).toBe("New feedback from Ada: Checkout fails");
      expect(blocks[0]).toMatchObject({
        text: { text: "*Ada*\nCheckout fails" },
      });
    });

    it("quotes the first sentence said when there is no note", () => {
      const { blocks, text } = build({
        firstSentence: "So when I click pay nothing happens.",
      });

      expect(text).toBe(
        'New feedback from Ada: "So when I click pay nothing happens."',
      );
      expect(blocks[0]).toMatchObject({
        text: { text: '*Ada*\n"So when I click pay nothing happens."' },
      });
    });

    it("falls back to the label with neither a note nor a first sentence", () => {
      const { blocks, text } = build();

      expect(text).toBe(
        "New feedback from Ada: Narrated recording, 1 min 48 s",
      );
      expect(blocks[0]).toMatchObject({
        text: { text: "*Ada*\nNarrated recording, 1 min 48 s" },
      });
    });

    it("reads Play narrated recording on its button", () => {
      expect(build().blocks.at(-1)).toEqual({
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Open in Specify" },
            url: dashboardUrl,
          },
          {
            type: "button",
            text: { type: "plain_text", text: "Play narrated recording" },
            url: playerUrl,
          },
        ],
      });
    });

    it("adds the duration to the context line after the page and the environment", () => {
      expect(contextTexts(build().blocks)).toEqual([
        "<https://example.com/settings|https://example.com/settings>",
        "Chrome · macOS",
        "1 min 48 s",
      ]);
    });

    it("gives no first sentence and no player button once the Recording was removed", () => {
      // A removal clears the duration and the transcript, and keeps the form.
      const { blocks, text } = build(
        { recordingDurationMs: null, firstSentence: null },
        null,
      );

      expect(text).toBe("New feedback from Ada: Narrated recording");
      expect(contextTexts(blocks)).toEqual([
        "<https://example.com/settings|https://example.com/settings>",
        "Chrome · macOS",
      ]);
      expect(blocks.at(-1)).toMatchObject({ type: "section" });
      expect(JSON.stringify(blocks)).not.toContain("Play");
    });

    it("keeps the automatic form's button and context line", () => {
      const { blocks } = build({
        comment: "The save button does nothing",
        recordingForm: "automatic",
        recordingDurationMs: 48_000,
      });

      expect(contextTexts(blocks)).toEqual([
        "<https://example.com/settings|https://example.com/settings>",
        "Chrome · macOS",
      ]);
      expect(JSON.stringify(blocks.at(-1))).toContain('"Play recording"');
    });
  });

  describe("text a Reviewer wrote", () => {
    function announce(
      feedback: Partial<Parameters<typeof buildFeedbackBlocks>[0]["feedback"]>,
    ) {
      return buildFeedbackBlocks({
        feedback: {
          reviewerName: "Ada",
          comment: "The save button does nothing",
          pageUrl: "https://example.com/settings",
          browserName: "Chrome",
          os: "macOS",
          ...feedback,
        },
        status: "new",
        actor: "human",
        dashboardUrl: "https://app.example.com/inbox?feedback=fb_1",
        screenshotUrl: null,
      });
    }

    function contextLine(blocks: Record<string, unknown>[]) {
      const context = blocks.find((block) => block.type === "context") as
        | { elements: { text: string }[] }
        | undefined;
      return context?.elements[0]?.text;
    }

    function sectionText(blocks: Record<string, unknown>[]) {
      const [first] = blocks as [{ text: { text: string } }];
      return first.text.text;
    }

    it("escapes Slack's control characters so no mention or tag is read as a command", () => {
      const { blocks, text } = announce({
        reviewerName: "<!channel> & co",
        comment: "The <Button> is too small & <!here> overlaps",
      });

      expect(sectionText(blocks)).toBe(
        "*&lt;!channel&gt; &amp; co*\nThe &lt;Button&gt; is too small &amp; &lt;!here&gt; overlaps",
      );
      expect(text).toBe(
        "New feedback from &lt;!channel&gt; &amp; co: The &lt;Button&gt; is too small &amp; &lt;!here&gt; overlaps",
      );
      expect(JSON.stringify(blocks)).not.toMatch(/<!(channel|here)>/);
    });

    it("escapes the page address so it cannot carry a link label of its own", () => {
      const { blocks } = announce({
        pageUrl: "https://example.com/?q=<!channel>&next=a|Click here",
      });

      expect(contextLine(blocks)).toBe(
        "<https://example.com/?q=&lt;!channel&gt;&amp;next=a%7CClick here|https://example.com/?q=&lt;!channel&gt;&amp;next=a|Click here>",
      );
    });

    it("escapes the video title", () => {
      const { blocks } = announce({
        pageUrl: null,
        videoId: "video_1",
        videoTitle: "Launch <draft> & notes",
        startMs: 0,
        endMs: null,
      });

      expect(contextLine(blocks)).toContain("Launch &lt;draft&gt; &amp; notes");
    });

    it("fits a very long comment in one section, ending it with an ellipsis", () => {
      const { blocks, text } = announce({ comment: "word ".repeat(1_000) });

      const section = sectionText(blocks);
      expect(section.length).toBe(3000);
      expect(section.startsWith("*Ada*\nword word")).toBe(true);
      expect(section.endsWith("…")).toBe(true);
      expect(text.endsWith("…")).toBe(true);
    });

    it("never cuts through an escaped character", () => {
      // The cut falls inside the 2,994th character's `&amp;`.
      const { blocks } = announce({ comment: `${"a".repeat(2_990)}&&&&` });

      const section = sectionText(blocks);
      expect(section.length).toBeLessThanOrEqual(3000);
      expect(section).toMatch(/(a|&amp;)…$/);
    });

    it("keeps a comment that fits as it is", () => {
      const comment = "x".repeat(3000 - "*Ada*\n".length);

      expect(sectionText(announce({ comment }).blocks)).toBe(
        `*Ada*\n${comment}`,
      );
    });
  });
});
