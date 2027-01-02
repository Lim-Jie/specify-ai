"use client";

import {
  SettingsActionRow,
  SettingsCard,
  SettingsSection,
} from "@/app/(authenticated)/_components/settings-section";
import type { GetWebhookEndpointOutput } from "@/app/_domains/webhooks/_services/get-webhook-endpoint";
import { DeleteWebhookEndpointButton } from "./delete-webhook-endpoint-button.client";
import { UpdateWebhookEndpointForm } from "./update-webhook-endpoint-form.client";
import { WebhookEndpointDestination } from "./webhook-endpoint-destination";
import { WebhookSigningSecretSection } from "./webhook-signing-secret-section.client";

type WebhookEndpointSettingsProps = {
  endpoint: GetWebhookEndpointOutput;
};

/** The Settings tab: destination, Signing secret and deletion. */
export function WebhookEndpointSettings({
  endpoint,
}: WebhookEndpointSettingsProps) {
  return (
    <div className="flex flex-col gap-12">
      <SettingsSection
        title="Destination"
        description="Where requests are sent, and what triggers them."
      >
        {endpoint.hasWebhooksFeature ? (
          <UpdateWebhookEndpointForm endpoint={endpoint} />
        ) : (
          <WebhookEndpointDestination endpoint={endpoint} />
        )}
      </SettingsSection>
      <WebhookSigningSecretSection
        endpointId={endpoint.id}
        signingSecret={endpoint.signingSecret}
        hasWebhooksFeature={endpoint.hasWebhooksFeature}
        isConfigured={endpoint.isConfigured}
      />
      <SettingsSection title="Delete endpoint">
        <SettingsCard>
          <SettingsActionRow
            action={
              <DeleteWebhookEndpointButton
                endpointId={endpoint.id}
                url={endpoint.url}
              />
            }
          >
            Removes the endpoint and its delivery history.
          </SettingsActionRow>
        </SettingsCard>
      </SettingsSection>
    </div>
  );
}
