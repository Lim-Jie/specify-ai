import { copyFileSync, readFileSync } from "node:fs";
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
    entry: ["./src/index.ts", "./src/react.ts"],
    format: "esm",
    dts: true,
    clean: true,
    platform: "browser",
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
      // Served as `/specify-recorder.js`: the Faster Fixes recorder, unchanged.
      copyFileSync(
        join(
          dirname(require.resolve("@fasterfixes/widget")),
          "recorder.iife.js",
        ),
        join(config.outDir, "specify-recorder.iife.js"),
      );
    },
  },
  {
    // Served as `/specify-voice.js`, requested on the first press of the AI
    // button. The ESM build reaches the same code with a dynamic `import()`.
    ...script,
    entry: { "specify-voice": "./src/voice/script.ts" },
    deps: { alwaysBundle: [/.*/] },
    onSuccess(config) {
      report(config.outDir, "specify-voice.iife.js", 900_000);
    },
  },
]);
