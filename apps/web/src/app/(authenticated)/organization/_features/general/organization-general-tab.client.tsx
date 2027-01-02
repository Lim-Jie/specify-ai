"use client";

import {
  SettingsCard,
  SettingsRow,
  SettingsSection,
} from "@/app/(authenticated)/_components/settings-section";
import { DeleteOrganizationSection } from "./delete-organization-section.client";
import { OrganizationLogoUpload } from "./organization-logo-upload.client";
import { UpdateOrganizationForm } from "./update-organization-form.client";

export function OrganizationGeneralTab() {
  return (
    <div className="flex flex-col gap-12">
      <SettingsSection title="General information">
        <SettingsCard>
          <SettingsRow label="Logo">
            <OrganizationLogoUpload />
          </SettingsRow>
          <UpdateOrganizationForm />
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="Danger zone">
        <DeleteOrganizationSection />
      </SettingsSection>
    </div>
  );
}
