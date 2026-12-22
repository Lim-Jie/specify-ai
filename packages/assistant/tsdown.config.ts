import { copyFileSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";

import { defineConfig } from "tsdown";

const require = createRequire(import.meta.url);

function report(outDir: string, fileName: string, maxBytes: number) {
  const file = readFileSync(join(outDir, fileName));
  console.log(
    `[assistant] ${fileName}: ${file.byteLength} bytes minified, ${gzipSync(file).byteLength} bytes gzip, ceiling ${maxBytes}`,
  );
  if (file.byteLength > maxBytes) {
    throw new Error(
      `[assistant] ${fileName} is ${file.byteLength} bytes minified, above the ${maxBytes} byte ceiling in tsdown.config.ts.`,
    );
  }
}

// The orb is used under React Bits' licence, which forbids redistributing it:
// the dashboard serves it, the npm package must never hold it.
function refuseOrb(outDir: string) {
  for (const fileName of readdirSync(outDir)) {
    if (!fileName.endsWith(".js") || fileName.endsWith(".iife.js")) continue;
    if (
      /Strands by React Bits|createOrb/.test(
        readFileSync(join(outDir, fileName), "utf8"),
      )
    ) {
      throw new Error(
        `[assistant] ${fileName} holds the React Bits orb, which may not be published on npm.`,
      );
    }
  }
}

const script = {
  format: "iife",
  dts: false,
  clean: false,
  minify: true,
  platform: "browser",
  define: { "process.env.NODE_ENV": '"production"' },
} as const;

export default defineConfig([
  {
    // Published on npm as `specify-ai`. What it imports from another package is
    // either in `dependencies` or bundled here. Knip cannot see that the bundled
    // code imports `@floating-ui/dom` and `zod`, so knip.json lists them.
    entry: ["./src/index.ts", "./src/react.ts"],
    format: "esm",
    dts: { sourcemap: false },
    sourcemap: false,
    clean: true,
    platform: "browser",
    deps: {
      // Private: nothing on npm answers to these names.
      alwaysBundle: [/^@workspace\//],
      // One file, where its npm package would install 9 MB. Bundling anything
      // else fails the build: add its notice to THIRD_PARTY_LICENSES.md.
      onlyBundle: ["@rrweb/record"],
    },
    onSuccess(config) {
      refuseOrb(config.outDir);
    },
  },
  {
    // Served as `/specify.js`. Loaded by every visitor, so the conversation
    // code and LiveKit stay out of it: a jump in its size means one got in.
    ...script,
    entry: { specify: "./src/script.ts" },
    deps: { alwaysBundle: [/.*/] },
    onSuccess(config) {
      // Raised from 150,000 at 153,208 bytes for the menu, its settings and the
      // widget's own growth, then from 160,000 at 164,927 bytes for the box where
      // a Reviewer types their PIN. No conversation code got in.
      report(config.outDir, "specify.iife.js", 170_000);
      // Served as `/specify-recorder.js`: the Specify recorder, unchanged.
      copyFileSync(
        join(dirname(require.resolve("@workspace/widget")), "recorder.iife.js"),
        join(config.outDir, "specify-recorder.iife.js"),
      );
    },
  },
  {
    // Served as `/specify-voice.js`, requested on the first press of the AI
    // button, by the script tag and the npm package alike.
    ...script,
    entry: { "specify-voice": "./src/voice/script.ts" },
    deps: { alwaysBundle: [/.*/] },
    onSuccess(config) {
      report(config.outDir, "specify-voice.iife.js", 900_000);
    },
  },
]);
