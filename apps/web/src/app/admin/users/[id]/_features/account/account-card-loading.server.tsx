import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { AccountAction } from "./account-action";

const BUTTON_WIDTHS = ["w-28", "w-36", "w-48", "w-36"];

export async function AccountCardLoading() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Account</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col divide-y">
        {BUTTON_WIDTHS.map((width, index) => (
          <AccountAction
            key={index}
            action={<Skeleton className={`h-10 ${width}`} />}
          >
            <Skeleton className="h-5 w-64" />
          </AccountAction>
        ))}
      </CardContent>
    </Card>
  );
}
