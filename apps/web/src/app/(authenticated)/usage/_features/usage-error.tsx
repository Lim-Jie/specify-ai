import { getErrorMessage } from "@/utils/error/get-error-message";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";

type UsageErrorProps = {
  error: unknown;
};

export function UsageError({ error }: UsageErrorProps) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Failed to load usage</EmptyTitle>
        <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
