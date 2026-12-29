import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { z } from "zod";

/** It has this long to end by itself before it is stopped. */
const EXIT_TIMEOUT_MS = 2_000;
const METHOD_NOT_FOUND = -32601;

const MessageSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string().optional(),
  params: z.unknown().optional(),
  result: z.unknown().optional(),
  error: z
    .object({
      code: z.number(),
      data: z.object({ http_status: z.number() }).optional().catch(undefined),
    })
    .optional(),
});

/** Holds no word of the program: one may name an account. */
export class AcpError extends Error {
  override name = "AcpError";
  readonly code: number;
  /** What xAI's server answered, when that is what went wrong. */
  readonly httpStatus: number | null;

  constructor(method: string, code: number, httpStatus: number | null) {
    super(
      `Grok answered ${method} with error ${code}${httpStatus === null ? "" : ` (HTTP ${httpStatus})`}.`,
    );
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

type AcpConnectionInput = {
  command: string;
  args: string[];
  cwd: string;
  env: Record<string, string>;
  onNotification: (method: string, params: unknown) => void;
  /** The result for the program, or undefined for what we don't do. */
  onRequest: (method: string, params: unknown) => unknown;
};

/** The Agent Client Protocol: one JSON-RPC message per line, both ways. */
export class AcpConnection {
  /** Settles once the program has ended. */
  readonly ended: Promise<void>;
  readonly #input: AcpConnectionInput;
  readonly #program: ChildProcessWithoutNullStreams;
  readonly #waiting = new Map<
    number,
    {
      method: string;
      resolve: (v: unknown) => void;
      reject: (e: Error) => void;
    }
  >();
  #lastId = 0;
  /** Why it was stopped, or that it ended by itself. */
  #end: Error | null = null;

  constructor(input: AcpConnectionInput) {
    this.#input = input;
    const { command, args, cwd, env } = input;
    this.#program = spawn(command, args, { cwd, env });
    const ended = Promise.withResolvers<undefined>();
    this.ended = ended.promise;
    const onEnd = (reason: string) => {
      this.#end ??= new Error(reason);
      for (const { reject } of this.#waiting.values()) reject(this.#end);
      this.#waiting.clear();
      ended.resolve(undefined);
    };
    this.#program.on("error", () => {
      onEnd("Grok could not be started.");
    });
    this.#program.on("close", (code) => {
      onEnd(`Grok ended with code ${code ?? "none"}.`);
    });
    // Writing to a program that has just ended is not an error of ours.
    this.#program.stdin.on("error", () => undefined);
    // Never logged, since it may name the account, but read: a full pipe would
    // hold the program up.
    this.#program.stderr.resume();
    createInterface({ input: this.#program.stdout }).on("line", (line) => {
      this.#read(line);
    });
  }

  async request<Result>(
    method: string,
    params: unknown,
    schema: z.ZodType<Result>,
  ): Promise<Result> {
    if (this.#end) throw this.#end;
    const id = ++this.#lastId;
    const answer = new Promise((resolve, reject) => {
      this.#waiting.set(id, { method, resolve, reject });
    });
    this.#send({ id, method, params });
    return schema.parse(await answer);
  }

  notify(method: string, params: unknown) {
    this.#send({ method, params });
  }

  /** At once, and whatever still waits for an answer gets `reason`. */
  kill(reason: Error) {
    this.#end ??= reason;
    this.#program.kill("SIGKILL");
  }

  async close() {
    this.#program.stdin.end();
    const timer = setTimeout(() => {
      this.#program.kill("SIGKILL");
    }, EXIT_TIMEOUT_MS);
    await this.ended;
    clearTimeout(timer);
  }

  #send(message: Record<string, unknown>) {
    this.#program.stdin.write(
      `${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`,
    );
  }

  #read(line: string) {
    // Stopped for a reason: nothing it still says counts.
    if (this.#end) return;
    const message = parseMessage(line);
    if (!message) return;
    const { id, method, params, result, error } = message;
    if (method === undefined) {
      if (typeof id !== "number") return;
      const waiting = this.#waiting.get(id);
      this.#waiting.delete(id);
      if (!waiting) return;
      if (!error) waiting.resolve(result);
      else {
        const status = error.data?.http_status ?? null;
        waiting.reject(new AcpError(waiting.method, error.code, status));
      }
      return;
    }
    if (id === undefined) {
      this.#input.onNotification(method, params);
      return;
    }
    const own = this.#input.onRequest(method, params);
    this.#send(
      own === undefined
        ? { id, error: { code: METHOD_NOT_FOUND, message: "Not supported." } }
        : { id, result: own },
    );
  }
}

function parseMessage(line: string) {
  try {
    return MessageSchema.parse(JSON.parse(line));
  } catch {
    return null;
  }
}
