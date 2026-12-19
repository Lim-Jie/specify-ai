import process from "node:process";

export type ModelReply =
  | { id: number; output: unknown }
  | { id: number; error: string };

/** The other end of `ModelRunner`: answers one request at a time. */
export function serveModel<Input>(answer: (input: Input) => Promise<unknown>) {
  let last = Promise.resolve();
  process.on("message", (message) => {
    const { id, input } = message as { id: number; input: Input };
    last = last.then(async () => {
      const reply = await answer(input).then(
        (output): ModelReply => ({ id, output }),
        (error: unknown): ModelReply => ({ id, error: String(error) }),
      );
      process.send?.(reply);
    });
  });
  // The service is gone, so nobody is left to answer.
  process.on("disconnect", () => {
    process.exit();
  });
  // Ctrl-C reaches every process: the service decides when this one stops.
  process.on("SIGINT", () => undefined);
  process.send?.("ready");
}
