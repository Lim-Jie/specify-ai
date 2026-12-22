import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { TriangleAlert } from "lucide-react";

type LimitReachedAlertProps = {
  /** When the next billing month starts. */
  resumesAt: Date;
  canUpdate: boolean;
};

export function LimitReachedAlert({
  resumesAt,
  canUpdate,
}: LimitReachedAlertProps) {
  return (
    <Alert variant="destructive">
      <TriangleAlert />
      <AlertTitle>Monthly limit reached</AlertTitle>
      <AlertDescription>
        The voice assistant is off in every project until{" "}
        {formatResume(resumesAt)}.{" "}
        {canUpdate
          ? "Raise the limit to turn it back on."
          : "An owner or admin can raise the limit."}
      </AlertDescription>
    </Alert>
  );
}

// A month that starts at midnight reads as a day alone.
function formatResume(date: Date) {
  const isMidnight = date.getHours() === 0 && date.getMinutes() === 0;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    ...(isMidnight ? {} : { hour: "numeric", minute: "2-digit" }),
  });
}
