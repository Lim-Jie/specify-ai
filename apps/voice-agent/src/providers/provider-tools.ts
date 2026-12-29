import type { ToolResultPart, ToolSet } from "ai";
import { tool } from "ai";
import { z } from "zod";

import type { ProviderLogin } from "../login.js";
import type { Tools } from "../page/page-tools.js";

type Output = ToolResultPart["output"];
type ToolCall = { toolName: string; input: unknown };

const Input = z.record(z.string(), z.unknown());

/** A ChatGPT plan takes tools only in a group. */
const PLAN_NAMESPACE = {
  name: "page",
  description: "Read and annotate the website under review.",
};

/** The page tools as each provider gets them: all there is, and never more. */
export function toToolSet(
  tools: Tools,
  { provider, kind }: Pick<ProviderLogin, "provider" | "kind">,
): ToolSet {
  return Object.fromEntries(
    tools.map(({ name, description, inputSchema }) => [
      name,
      tool({
        description,
        inputSchema: z.object(inputSchema as z.ZodRawShape),
        // It would otherwise make every optional field a required one.
        ...(provider === "openai" && { strict: false }),
        ...(kind === "plan" && {
          providerOptions: { openai: { namespace: PLAN_NAMESPACE } },
        }),
      }),
    ]),
  );
}

/** Never throws: the model is told what went wrong, and goes on from there. */
export async function runTool(
  tools: Tools,
  { toolName, input }: ToolCall,
): Promise<Output> {
  const called = tools.find(({ name }) => name === toolName);
  if (!called) return { type: "error-text", value: "There is no such tool." };
  try {
    const { content, isError } = await called.handler(
      Input.parse(input),
      undefined,
    );
    const value = content
      .flatMap((part) => (part.type === "text" ? [part.text] : []))
      .join("\n");
    return { type: isError ? "error-text" : "text", value };
  } catch {
    return { type: "error-text", value: "It did not work." };
  }
}
