import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

import { defineConfig } from "tsdown";

import { shrinkStyles } from "./src/shrink-styles.ts";

// Footprint ceiling for the minified IIFE, checked on every build (CI builds
// the packages in each job, so going over fails the pull request). Set from
// the first green 1.0.0 build, 86,764 bytes, plus a margin of about 10% so
// ordinary fixes fit. Raise it deliberately, in its own commit, when a
// feature justifies the weight. Raised to 100,000 when the script gained the
// loader of the recorder file, at 95,256 bytes, with room for the rest of
// Recording (compression, upload and the comment form's line). Raised to
// 105,000 for area Selection, at 100,346 bytes with the Pin redrawing the
// area, with room for the cursor hint. Raised to 119,000 for the narrated
// Recording, at 108,107 bytes with its 36 labels, the microphone control and
// the card before the start, with room for the pill and the send card, whose
// interface lives in the script while their logic lives in the recorder file.
// Raised to 121,000 once the whole flow was built, at 119,247 bytes with the
// focus the cards hand back and the pill's status for screen readers, with
// room for small fixes; the resume after a page load raises it again.
// Raised to 124,000 for the resume after a full page load, at 121,263 bytes
// with the unsent Recording's card that closes and the pages that take part
// without the offer, with room for the paused line and the stopped card.
// Raised to 130,000 for the timeline of Feedback with its Screenshots.
// Raised to 144,000 at 138,983 bytes for the before and after of each Feedback,
// the enlarged Screenshot, the dark theme and the shade around a Selection.
// Raised to 152,000 at 147,271 bytes for the box where a Reviewer types their PIN.
// Raised to 155,000 at 152,562 bytes for the rules that keep private text out of
// a comment and its selectors, with room for small fixes.
const IIFE_MAX_BYTES = 155_000;

// The same rule for the recorder file the script loads for Reviewers only. Set
// from its first measured build, 74,581 bytes, plus a margin of about 10%.
// Raised to 86,000 for the narrated Recording's audio capture, at 78,073
// bytes, with room for the local store and the upload, which live there too.
// Raised to 92,000 for the narrated Recording's limits, at 86,387 bytes, with
// room for the Diagnostic Trail's budget, which lives there too.
// Raised to 95,000 for the resume after a full page load, at 92,556 bytes
// with the stop-and-send floor, with room for the upload that resumes, the
// limits and the Trail across pages, the other tabs and the paused line.
// Raised to 98,000 for Safari's back/forward cache, at 95,114 bytes with the
// voice asked for again on a restored page, with room for the Diagnostic
// Trail across page loads.
// Raised to 100,000 for the secrets hidden in the page address it records, at
// 99,077 bytes with the redaction it bundles from widget-core, with room for
// small fixes.
// Raised to 107,000 at 105,293 bytes for the rules that keep masked attributes,
// web components and frames out of a Recording, with room for small fixes.
// Raised to 109,500 at 109,336 bytes for the secrets hidden in paths, in links
// and in the addresses of frames. The next addition needs room.
const RECORDER_MAX_BYTES = 109_500;

function checkCeiling(outDir: string, fileName: string, maxBytes: number) {
  const file = readFileSync(join(outDir, fileName));
  console.log(
    `[widget] ${fileName}: ${file.byteLength} bytes minified, ${gzipSync(file).byteLength} bytes gzip, ceiling ${maxBytes}`,
  );
  if (file.byteLength > maxBytes) {
    throw new Error(
      `[widget] ${fileName} is ${file.byteLength} bytes minified, above the ${maxBytes} byte ceiling in tsdown.config.ts.`,
    );
  }
}

export default defineConfig([
  {
    entry: ["./src/index.ts", "./src/internal.ts", "./src/testing.ts"],
    format: "esm",
    dts: true,
    clean: true,
    platform: "browser",
  },
  {
    // The script embed: one self-contained file, `dist/widget.iife.js`. A dependency left out here becomes an undefined
    // global and the script throws on load.
    entry: { widget: "./src/script.ts" },
    format: "iife",
    dts: false,
    clean: false,
    minify: true,
    platform: "browser",
    plugins: [{ name: "shrink-styles", transform: shrinkStyles }],
    deps: {
      alwaysBundle: [
        "@workspace/widget-core",
        "@floating-ui/dom",
        "modern-screenshot",
      ],
    },
    // Rolldown only warns of such a dependency (MISSING_GLOBAL_NAME).
    failOnWarn: true,
    onSuccess(config) {
      checkCeiling(config.outDir, "widget.iife.js", IIFE_MAX_BYTES);
    },
  },
  {
    // The recorder file, `dist/recorder.iife.js`, which the script inserts for
    // a Reviewer only. A framework Embed reaches the same code through the ESM
    // build's dynamic `import()` instead. Self-contained like the script: a
    // dependency left out here throws on load and no Recording starts.
    entry: { recorder: "./src/recorder/script.ts" },
    format: "iife",
    dts: false,
    clean: false,
    minify: true,
    platform: "browser",
    deps: { alwaysBundle: ["@rrweb/record", "@workspace/widget-core"] },
    // Fails the build on such a dependency, as for the script.
    failOnWarn: true,
    onSuccess(config) {
      checkCeiling(config.outDir, "recorder.iife.js", RECORDER_MAX_BYTES);
    },
  },
]);
