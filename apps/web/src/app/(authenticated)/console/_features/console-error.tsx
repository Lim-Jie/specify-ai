import { getErrorMessage } from "@/utils/error/get-error-message";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";

type ConsoleErrorProps = {
  error: unknown;
};

export function ConsoleError({ error }: ConsoleErrorProps) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Failed to load projects</EmptyTitle>
        <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
