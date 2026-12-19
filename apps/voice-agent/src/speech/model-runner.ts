import type { ChildProcess } from "node:child_process";
import { fork } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { InferenceRunner } from "@livekit/agents";

import type { ModelReply } from "./model-process.js";
import { siblingModule } from "../sibling-module.js";

type Waiting = {
  resolve: (output: unknown) => void;
  reject: (error: Error) => void;
};

/**
 * Keeps one speech model in a process of its own. A model blocks its process
 * while it runs, and the two models come with different builds of the same
 * native library, which can't be loaded side by side.
 */
export abstract class ModelRunner<Input, Output> extends InferenceRunner<
  Input,
  Output
> {
  readonly #module: string;
  #child: Promise<ChildProcess> | null = null;
  readonly #waiting = new Map<number, Waiting>();
  #lastId = 0;

  constructor(module: string) {
    super();
    this.#module = module;
  }

  async initialize() {
    await this.#start();
  }

  async run(input: Input): Promise<Output> {
    const child = await this.#start();
    const id = ++this.#lastId;
    const answer = new Promise<unknown>((resolve, reject) => {
      this.#waiting.set(id, { resolve, reject });
    });
    child.send({ id, input });
    return (await answer) as Output;
  }

  async close() {
    const child = await this.#child?.catch(() => null);
    child?.kill();
  }

  /** Starts the process, or starts it again after a crash. */
  #start() {
    this.#child ??= this.#launch();
    return this.#child;
  }

  async #launch() {
    const child = fork(fileURLToPath(siblingModule(this.#module)), {
      serialization: "advanced",
    });
    child.on("exit", () => {
      this.#child = null;
      const error = new Error(`${this.#module} stopped.`);
      for (const { reject } of this.#waiting.values()) reject(error);
      this.#waiting.clear();
    });
    const gone = new AbortController();
    child.once("exit", () => {
      gone.abort(new Error(`${this.#module} could not start. See its output.`));
    });
    // The first message says the model is loaded.
    await once(child, "message", { signal: gone.signal });
    child.on("message", (message) => {
      this.#onReply(message as ModelReply);
    });
    return child;
  }

  #onReply(reply: ModelReply) {
    const waiting = this.#waiting.get(reply.id);
    this.#waiting.delete(reply.id);
    if ("error" in reply) {
      waiting?.reject(new Error(reply.error));
      return;
    }
    waiting?.resolve(reply.output);
  }
}
