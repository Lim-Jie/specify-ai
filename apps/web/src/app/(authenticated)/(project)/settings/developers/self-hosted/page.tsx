import { getLivekitConfig } from "@/server/livekit/livekit-config";
import { DeveloperDocsPage } from "../_features/developer-docs-page.client";

export default function Page() {
  return (
    <DeveloperDocsPage
      hosting="self-hosted"
      voiceUrl={getLivekitConfig()?.publicUrl ?? null}
    />
  );
}
