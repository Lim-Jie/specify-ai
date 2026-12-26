import { NextResponse } from "next/server";

/** The 413 of every route whose errors are a plain `{ error }` body. */
export function requestTooLargeResponse() {
  return NextResponse.json(
    { error: "The request is too large." },
    { status: 413 },
  );
}
