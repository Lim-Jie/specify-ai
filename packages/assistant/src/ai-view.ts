import type { AI_VIEW_WINDOW_NAME as ProtocolName } from "@workspace/voice-protocol";

// Spelled out rather than imported: the protocol's module brings Zod with it,
// which the first file must not carry. The type keeps the two equal.
const AI_VIEW_WINDOW_NAME: typeof ProtocolName = "specify-ai-view";

/** Whether this page is the assistant's own copy of the site. */
export function isAiView(view: Window) {
  if (view.name === AI_VIEW_WINDOW_NAME) return true;
  try {
    // A site script may reset `window.name`; the frame keeps its own.
    return view.frameElement?.getAttribute("name") === AI_VIEW_WINDOW_NAME;
  } catch {
    return false;
  }
}
