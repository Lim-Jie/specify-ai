import { DashboardSection } from "@/app/(authenticated)/_features/dashboard/dashboard-section";
import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { Separator } from "@workspace/ui/components/separator";
import { AccountDeletionButton } from "./_features/account-deletion/account-deletion-button.client";
import { ClaudeConnectionSection } from "./_features/claude-connection/claude-connection-section.client";
import { EmailForm } from "./_features/email/email-form.client";
import { PasswordForm } from "./_features/password/password-form.client";
import { ProfileAvatarUpload } from "./_features/profile/profile-avatar-upload.client";
import { ProfileForm } from "./_features/profile/profile-form.client";

export default function AccountSettingsPage() {
  return (
    <DashboardPageContent breadcrumbs={[{ label: "Account settings" }]}>
      <div className="flex flex-col gap-12">
        <DashboardSection
          title="Profile"
          cardTitle="Profile"
          cardClassName="lg:max-w-md"
        >
          <div className="flex flex-col gap-6">
            <ProfileAvatarUpload />
            <Separator />
            <ProfileForm />
          </div>
        </DashboardSection>

        <DashboardSection
          title="Email"
          description="Used to sign in."
          cardTitle="Email"
          cardClassName="lg:max-w-md"
        >
          <EmailForm />
        </DashboardSection>

        <DashboardSection
          title="Password"
          cardTitle="Password"
          cardClassName="lg:max-w-md"
        >
          <PasswordForm />
        </DashboardSection>

        <ClaudeConnectionSection />

        <DashboardSection
          title="Delete account"
          description="Permanently deletes your account and your data."
          cardTitle="Delete account"
          cardClassName="lg:max-w-md"
        >
          <AccountDeletionButton />
        </DashboardSection>
      </div>
    </DashboardPageContent>
  );
}
