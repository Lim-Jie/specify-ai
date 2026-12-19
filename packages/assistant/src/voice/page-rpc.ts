import { PAGE_RPC } from "@workspace/voice-protocol";
import type {
  PageRpcName,
  PageRpcParams,
  PageRpcResult,
} from "@workspace/voice-protocol";

import { encodeReply, failure, PageError } from "./rpc-reply.js";

export type PageHandlers = {
  [Name in PageRpcName]: (
    params: PageRpcParams<Name>,
    /** How long the assistant still waits for the answer. */
    timeoutMs: number,
  ) => Promise<PageRpcResult<Name>> | PageRpcResult<Name>;
};

type RpcCall = { payload: string; responseTimeout: number };

// The answer must leave before the caller gives up on it.
const REPLY_MARGIN_MS = 1500;
const SHORTEST_WORK_MS = 2000;

function parsePayload(payload: string): unknown {
  try {
    return payload.trim() === "" ? {} : JSON.parse(payload);
  } catch {
    throw new PageError("invalid_params", "The payload is not valid JSON.");
  }
}

function parseParams<Name extends PageRpcName>(name: Name, payload: string) {
  const result = PAGE_RPC[name].params.safeParse(parsePayload(payload));
  if (!result.success) {
    const [issue] = result.error.issues;
    const field = issue?.path.join(".") ?? "";
    throw new PageError(
      "invalid_params",
      `${field ? `${field}: ` : ""}${issue?.message ?? "Invalid parameters."}`,
    );
  }
  // The table pairs each name with its own schema, which TypeScript cannot
  // follow through an index.
  return result.data as PageRpcParams<Name>;
}

/**
 * Answers the assistant's calls, one at a time: they act on one page, and a
 * read must not run while a link is being followed.
 */
export function createPageRpc(handlers: PageHandlers) {
  let previous: Promise<unknown> = Promise.resolve();

  async function run<Name extends PageRpcName>(
    name: Name,
    { payload, responseTimeout }: RpcCall,
    receivedAt: number,
  ) {
    try {
      const params = parseParams(name, payload);
      const left =
        responseTimeout - REPLY_MARGIN_MS - (Date.now() - receivedAt);
      const data = await handlers[name](
        params,
        Math.max(left, SHORTEST_WORK_MS),
      );
      return encodeReply({ ok: true, data });
    } catch (error) {
      return encodeReply(failure(error));
    }
  }

  return (Object.keys(PAGE_RPC) as PageRpcName[]).map((name) => ({
    method: PAGE_RPC[name].method,
    answer(call: RpcCall): Promise<string> {
      const receivedAt = Date.now();
      const reply = previous.then(() => run(name, call, receivedAt));
      previous = reply;
      return reply;
    },
  }));
}
