import { serveAssistantScript } from "@/server/assistant-scripts/serve-assistant-script";

export function GET(request: Request) {
  return serveAssistantScript("specify.iife.js", request.headers);
}
