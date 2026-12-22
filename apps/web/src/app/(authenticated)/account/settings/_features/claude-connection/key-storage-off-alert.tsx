import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";

/** For owners and admins, on a server that cannot encrypt a key. */
export function KeyStorageOffAlert() {
  return (
    <Alert variant="destructive">
      <AlertTitle>API keys cannot be saved on this server</AlertTitle>
      <AlertDescription>
        Set VOICE_TOKEN_ENCRYPTION_KEY in the server&apos;s environment.
      </AlertDescription>
    </Alert>
  );
}
