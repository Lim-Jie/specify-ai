import {
  SettingsActionRow,
  SettingsCard,
  SettingsRow,
  SettingsSection,
} from "@/app/(authenticated)/_components/settings-section";
import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { AccountDeletionButton } from "./_features/account-deletion/account-deletion-button.client";
import { EmailForm } from "./_features/email/email-form.client";
import { PasswordForm } from "./_features/password/password-form.client";
import { ProfileAvatarUpload } from "./_features/profile/profile-avatar-upload.client";
import { ProfileForm } from "./_features/profile/profile-form.client";

export default function AccountSettingsPage() {
  return (
    <DashboardPageContent
      title="Account settings"
      width="settings"
      breadcrumbs={[{ label: "Account settings" }]}
    >
      <div className="flex flex-col gap-12">
        <SettingsSection title="Profile">
          <SettingsCard>
            <SettingsRow label="Avatar">
              <ProfileAvatarUpload />
            </SettingsRow>
            <ProfileForm />
          </SettingsCard>
        </SettingsSection>

        <SettingsSection title="Email">
          <SettingsCard>
            <EmailForm />
          </SettingsCard>
        </SettingsSection>

        <SettingsSection title="Password">
          <SettingsCard>
            <PasswordForm />
          </SettingsCard>
        </SettingsSection>

        <SettingsSection title="Danger zone">
          <SettingsCard>
            <SettingsActionRow action={<AccountDeletionButton />}>
              Permanently deletes your account and the organizations you own
              alone.
            </SettingsActionRow>
          </SettingsCard>
        </SettingsSection>
      </div>
    </DashboardPageContent>
  );
}
