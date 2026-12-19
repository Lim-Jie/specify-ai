import { DashboardSection } from "@/app/(authenticated)/_features/dashboard/dashboard-section";
import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { ClaudeTokenSection } from "./_features/claude-token/claude-token-section.client";
import { VoiceLiveUpdates } from "./_features/live-updates/voice-live-updates.client";
import { VoiceServerNotice } from "./_features/voice-server-notice.client";
import { VoiceSettingsForm } from "./_features/voice-settings/voice-settings-form.client";
import { PlanUsagePanel } from "./_features/voice-usage/plan-usage-panel.client";
import { VoiceUsagePanel } from "./_features/voice-usage/voice-usage-panel.client";

export default function AdminVoicePage() {
  return (
    <DashboardPageContent
      title="Voice assistant"
      breadcrumbs={[
        { label: "Dashboard", link: "/admin" },
        { label: "Voice assistant", link: "/admin/voice" },
      ]}
    >
      <div className="flex flex-col gap-12 pb-8">
        <VoiceLiveUpdates />
        <VoiceServerNotice />

        <DashboardSection
          title="Claude subscription"
          description="The assistant runs on your own Claude plan. One token serves every project."
          cardTitle="Claude subscription token"
          cardClassName="lg:max-w-lg"
        >
          <ClaudeTokenSection />
        </DashboardSection>

        <DashboardSection
          title="Assistant"
          description="Changes apply from the next conversation. The limit applies at once."
          cardTitle="Assistant settings"
          cardClassName="lg:max-w-lg"
        >
          <VoiceSettingsForm />
        </DashboardSection>

        <DashboardSection
          title="Plan limits"
          description="How much of the plan is used, as Claude reported it on the last turn."
          cardTitle="Plan limits"
          cardClassName="lg:max-w-lg"
        >
          <PlanUsagePanel />
        </DashboardSection>

        <VoiceUsagePanel />
      </div>
    </DashboardPageContent>
  );
}
