import { Card, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { FactList } from "../fact-list";

export function SubscriptionCardLoading() {
  return (
    <Card className="pb-0">
      <CardHeader>
        <CardTitle>Subscription</CardTitle>
      </CardHeader>
      <FactList
        facts={[
          { label: "Plan", value: <Skeleton className="h-5 w-32" /> },
          { label: "Status", value: <Skeleton className="h-5 w-20" /> },
        ]}
      />
    </Card>
  );
}
