import { getLivekitConfig } from "@/server/livekit/livekit-config";
import { resolve } from "node:path";
import { DeveloperDocsPage } from "../_features/developer-docs-page.client";

// A development server runs from the reader's own checkout, in apps/web. A
// deployed one runs from a folder that means nothing to them.
function getCheckoutPath() {
  if (process.env.NODE_ENV !== "development") return null;
  return resolve(process.cwd(), "../..");
}

export default function Page() {
  return (
    <DeveloperDocsPage
      hosting="local"
      voiceUrl={getLivekitConfig()?.publicUrl ?? null}
      checkoutPath={getCheckoutPath()}
    />
  );
}
