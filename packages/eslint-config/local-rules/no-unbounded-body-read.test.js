import { RuleTester } from "eslint";
import { describe, it } from "vitest";

import { noUnboundedBodyReadRule } from "./no-unbounded-body-read.js";

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
  languageOptions: { ecmaVersion: 2022, sourceType: "module" },
});

ruleTester.run("no-unbounded-body-read", noUnboundedBodyReadRule, {
  valid: [
    {
      name: "a read within a limit",
      code: "async function POST(req) { return readJsonWithin(req); }",
    },
    {
      name: "a file of a form already read",
      code: "async function POST(req) { return file.arrayBuffer(); }",
    },
    {
      name: "the answer of another service",
      code: "async function POST(req) { return response.json(); }",
    },
    {
      name: "another part of the request",
      code: "function POST(req) { return req.headers.get('x-api-key'); }",
    },
  ],
  invalid: [
    ...["arrayBuffer", "blob", "bytes", "formData", "json", "text"].map(
      (method) => ({
        name: `req.${method}()`,
        code: `async function POST(req) { return await req.${method}(); }`,
        errors: [{ messageId: "unboundedRead", data: { name: "req", method } }],
      }),
    ),
    {
      name: "a read whose failure is caught",
      code: "async function POST(request) { return request.json().catch(() => null); }",
      errors: [{ messageId: "unboundedRead" }],
    },
  ],
});
