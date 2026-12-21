import { getErrorMessage } from "@/utils/error/get-error-message";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { AlertCircle } from "lucide-react";

type ConsoleErrorProps = {
  error: unknown;
};

export function ConsoleError({ error }: ConsoleErrorProps) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <AlertCircle />
        </EmptyMedia>
        <EmptyTitle>Failed to load the console</EmptyTitle>
        <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
