import { type RequestType, RequestTypeSchema } from "@workspace/voice-protocol";

// Which side of the product a Feedback concerns. The DB column is a free-form
// String, null when nobody classified it.
export const RequestTypeEnum = RequestTypeSchema;
export type { RequestType };

export const REQUEST_TYPE_LABELS = {
  frontend: "Frontend",
  backend: "Backend",
  both: "Frontend and backend",
} satisfies Record<RequestType, string>;

/** The stored value, or null for an unset or unknown one. */
export function readRequestType(
  stored: string | null | undefined,
): RequestType | null {
  const parsed = RequestTypeEnum.safeParse(stored);
  return parsed.success ? parsed.data : null;
}
