import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";

type UnreadableKeyAlertProps = {
  canUpdate: boolean;
  canStore: boolean;
};

/** For a key that was saved under another encryption key. */
export function UnreadableKeyAlert({
  canUpdate,
  canStore,
}: UnreadableKeyAlertProps) {
  return (
    <Alert variant="destructive">
      <AlertTitle>This key cannot be read</AlertTitle>
      <AlertDescription>
        The server&apos;s encryption key has changed since it was saved.{" "}
        {describeFix({ canUpdate, canStore })}
      </AlertDescription>
    </Alert>
  );
}

function describeFix({ canUpdate, canStore }: UnreadableKeyAlertProps) {
  if (!canUpdate) return "An owner or admin can replace it.";
  if (canStore) return "Replace it to turn it back on.";
  return "Set VOICE_TOKEN_ENCRYPTION_KEY in the server's environment, then replace it.";
}
