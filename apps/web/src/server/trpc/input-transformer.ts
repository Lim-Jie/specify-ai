import { TRPCError } from "@trpc/server";
import superjson from "superjson";

// superjson notes beside an input which of its values JSON has no form for: a
// date, an `undefined`. The forms of the dashboard have a few of them.
const NOTES_MAX_LENGTH = 4 * 1024;

type SerializedInput = Parameters<typeof superjson.deserialize>[0];

/** superjson for what a client sends, with a limit on those notes. */
export const inputTransformer = {
  serialize: (input: unknown) => superjson.serialize(input),
  deserialize(input: SerializedInput): unknown {
    if (JSON.stringify(input.meta ?? null).length > NOTES_MAX_LENGTH) {
      throw new TRPCError({
        code: "PAYLOAD_TOO_LARGE",
        message: "The request is too large.",
      });
    }
    return superjson.deserialize(input);
  },
};
