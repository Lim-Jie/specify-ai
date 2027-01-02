import { getUserAccount } from "@/app/admin/users/_services/get-user-account";
import { requireAdmin } from "@/server/auth/require-admin";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { DeleteUserButton } from "./delete-user/delete-user-button.client";
import { ImpersonateUserButton } from "./impersonate-user/impersonate-user-button.client";
import { RequestPasswordResetButton } from "./request-password-reset/request-password-reset-button.client";
import { RevokeUserSessionsButton } from "./revoke-user-sessions/revoke-user-sessions-button.client";
import { AccountAction } from "./account-action";

type AccountCardProps = {
  userId: string;
};

export async function AccountCard({ userId }: AccountCardProps) {
  await requireAdmin();

  const { email, hasCredentialProvider } = await getUserAccount({ userId });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Account</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col divide-y">
        <AccountAction
          action={
            <ImpersonateUserButton userId={userId} userEmail={email ?? ""} />
          }
        >
          Use Specify signed in as this person.
        </AccountAction>
        {hasCredentialProvider && (
          <AccountAction
            action={<RequestPasswordResetButton userId={userId} />}
          >
            Email them a link to choose a new password.
          </AccountAction>
        )}
        <AccountAction action={<RevokeUserSessionsButton userId={userId} />}>
          End every session of this account.
        </AccountAction>
        <AccountAction action={<DeleteUserButton userId={userId} />}>
          Delete this account for good.
        </AccountAction>
      </CardContent>
    </Card>
  );
}
