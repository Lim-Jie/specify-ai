import { getLivekitConfig } from "@/server/livekit/livekit-config";
import { DeveloperDocsPage } from "../_features/developer-docs-page.client";
import { getGuideVoiceAddress } from "../_helpers/get-guide-origin";

export default function Page() {
  const voiceAddress = getGuideVoiceAddress(
    getLivekitConfig()?.publicUrl ?? null,
  );
  return <DeveloperDocsPage site="deployed" voiceAddress={voiceAddress} />;
}
