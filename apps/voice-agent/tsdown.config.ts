import { defineConfig } from "tsdown";

export default defineConfig({
  // Each one is started by path: by LiveKit, by a fork or by a script.
  entry: [
    "./src/main.ts",
    "./src/agent.ts",
    "./src/download-models.ts",
    "./src/speech/stt-runner.ts",
    "./src/speech/tts-runner.ts",
    "./src/speech/stt-process.ts",
    "./src/speech/tts-process.ts",
  ],
  format: "esm",
  platform: "node",
  target: "node22",
  clean: true,
  dts: false,
  // `sibling-module.ts` finds the other entries beside the running file, so the
  // output keeps the layout of `src`.
  unbundle: true,
  // `.js`, as `pnpm start` and the Docker image expect, instead of `.mjs`.
  fixedExtension: false,
});
