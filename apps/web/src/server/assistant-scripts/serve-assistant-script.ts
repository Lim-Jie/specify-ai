import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const DIST = join(process.cwd(), "node_modules/@specify/assistant/dist");

const HEADERS = {
  "Content-Type": "text/javascript; charset=utf-8",
  // A staging site on any origin may load these public files.
  "Access-Control-Allow-Origin": "*",
  "Cross-Origin-Resource-Policy": "cross-origin",
};

type AssistantScript =
  | "specify.iife.js"
  | "specify-voice.iife.js"
  | "specify-recorder.iife.js";

/** A build output of packages/assistant, as a script a site can embed. */
export async function serveAssistantScript(
  script: AssistantScript,
  requestHeaders: Headers,
): Promise<Response> {
  const content = await readScript(script);
  if (!content) {
    return new Response(
      `${script} is not built. Run: pnpm --filter @specify/assistant build\n`,
      {
        status: 404,
        headers: {
          ...HEADERS,
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const etag = `"${createHash("sha256").update(content).digest("base64url")}"`;
  const headers = {
    ...HEADERS,
    ETag: etag,
    // The address has no version in it, so a deployment must reach a site soon.
    "Cache-Control":
      process.env.NODE_ENV === "production"
        ? "public, max-age=300, stale-while-revalidate=86400"
        : "no-cache",
  };

  // A compressing server in front turns the tag into a weak one.
  if (requestHeaders.get("if-none-match")?.includes(etag)) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(content, { headers });
}

async function readScript(script: AssistantScript) {
  try {
    return await readFile(join(DIST, script), "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}
