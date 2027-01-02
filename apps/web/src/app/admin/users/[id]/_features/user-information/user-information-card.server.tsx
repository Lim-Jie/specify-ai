import { getUserDisplayName } from "@/app/_domains/user/_helpers/get-user-display-name";
import { requireAdmin } from "@/server/auth/require-admin";
import { Card, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { EmailInformation } from "./email/email-information.client";
import { getUserInformation } from "@/app/admin/users/_services/get-user-information";
import { FactList } from "../fact-list";

type UserInformationCardProps = {
  userId: string;
};

export async function UserInformationCard({
  userId,
}: UserInformationCardProps) {
  await requireAdmin();

  const user = await getUserInformation({ userId });

  if (!user) {
    return null;
  }

  const username = getUserDisplayName(user);

  return (
    <Card className="pb-0 [&_dl]:border-b-0">
      <CardHeader>
        <CardTitle>User information</CardTitle>
      </CardHeader>
      <FactList
        facts={[
          { label: "Name", value: username },
          { label: "Email", value: <EmailInformation userId={userId} /> },
        ]}
      />
    </Card>
  );
}
