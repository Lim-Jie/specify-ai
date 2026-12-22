import { isVoiceEnabled } from "@/app/_domains/voice";
import {
  checkResourceLimit,
  getNarratedRecordingAllowance,
  resolveOrganizationPlan,
} from "@/server/auth/subscription";
import { isVoiceConfigured } from "@/server/livekit/livekit-config";
import { prisma } from "@workspace/db";

type GetWidgetConfigInput = {
  organizationId: string;
  /** The Project's widget config, as the Project resolution includes it. */
  widgetConfig: { enabled: boolean; voiceEnabled: boolean } | null;
};

/**
 * What an embedding page needs to render the widget: whether the Project left
 * it on, whether its Plan still carries the Specify branding, and what its
 * Plan allows of a narrated Recording, and whether Speak with AI will be
 * offered once a Reviewer has a PIN. A Project with no widget config row
 * counts as enabled, so a widget installed before the setting existed keeps
 * working. The narrated Recording fields serve display only: the refusal at
 * the upload is what binds.
 */
export async function getWidgetConfig({
  organizationId,
  widgetConfig,
}: GetWidgetConfigInput) {
  const [plan, allowance, feedbackCapacity] = await Promise.all([
    resolveOrganizationPlan(organizationId, prisma),
    getNarratedRecordingAllowance(organizationId, prisma),
    // A narrated Recording is a Feedback: a Plan at its Feedback count cannot
    // receive one either.
    checkResourceLimit(organizationId, "feedbacks", prisma),
  ]);

  return {
    enabled: widgetConfig?.enabled ?? true,
    branding: !plan.limits.whiteLabel,
    narratedRecordingOffered: allowance.allowed && feedbackCapacity.allowed,
    narratedRecordingMaxDurationSeconds: allowance.maxDurationSeconds,
    // The Widget asks the voice config for it after a PIN; a setup check that
    // has no PIN reads it here.
    voiceEnabled: isVoiceEnabled(widgetConfig) && isVoiceConfigured(),
  };
}

export type GetWidgetConfigOutput = Awaited<ReturnType<typeof getWidgetConfig>>;
