import { Card, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { FactList } from "../fact-list";

export async function UserInformationCardLoading() {
  return (
    <Card className="pb-0">
      <CardHeader>
        <CardTitle>User information</CardTitle>
      </CardHeader>
      <FactList
        facts={[
          { label: "Name", value: <Skeleton className="h-5 w-40" /> },
          { label: "Email", value: <Skeleton className="h-5 w-56" /> },
        ]}
      />
    </Card>
  );
}
