// `request.json()` and its siblings read a body to its end, however long it is.
// A route reads it through `@/server/http/read-body-within`, which counts the
// bytes as they arrive and stops at a limit; a handler a library exports is
// wrapped in `withBodyLimit`.
//
// The rule goes by the name of the variable, `req` or `request`, which is what
// every handler of the tree calls it: a `Response` and a `File` have the same
// methods and are fine to read.

const REQUEST_NAMES = new Set(["req", "request"]);
const BODY_READERS = new Set([
  "arrayBuffer",
  "blob",
  "bytes",
  "formData",
  "json",
  "text",
]);

export const noUnboundedBodyReadRule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "A route may not read a request body without a limit. It uses `readJsonWithin`, `readTextWithin` or `readFormDataWithin`.",
    },
    schema: [],
    messages: {
      unboundedRead:
        "`{{name}}.{{method}}()` reads a body of any size. Read it with `readJsonWithin`, `readTextWithin` or `readFormDataWithin` from `@/server/http/read-body-within`, or wrap a library's handler in `withBodyLimit`, and answer 413 when it is too large.",
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        const { callee } = node;
        if (callee.type !== "MemberExpression" || callee.computed) return;
        if (callee.object.type !== "Identifier") return;
        if (!REQUEST_NAMES.has(callee.object.name)) return;
        if (!BODY_READERS.has(callee.property.name)) return;

        context.report({
          node,
          messageId: "unboundedRead",
          data: { name: callee.object.name, method: callee.property.name },
        });
      },
    };
  },
};
