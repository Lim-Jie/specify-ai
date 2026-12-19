import { config } from "@workspace/eslint-config/base";

/** @type {import("eslint").Linter.Config} */
export default [
  // Whatever the running service keeps there.
  { ignores: [".data/**"] },
  ...config,
];
