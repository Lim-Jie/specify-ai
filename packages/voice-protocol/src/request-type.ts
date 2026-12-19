import { z } from "zod";

/** Which side of the product a request concerns. Null means not classified. */
export const REQUEST_TYPES = ["frontend", "backend", "both"] as const;

export const RequestTypeSchema = z.enum(REQUEST_TYPES);

export type RequestType = z.infer<typeof RequestTypeSchema>;
