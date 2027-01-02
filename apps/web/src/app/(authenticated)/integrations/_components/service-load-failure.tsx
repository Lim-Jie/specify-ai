import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";

type ServiceLoadFailureProps = {
  /** The name of the service, such as "GitHub". */
  service: string;
};

export function ServiceLoadFailure({ service }: ServiceLoadFailureProps) {
  return (
    <Alert variant="destructive">
      <AlertTitle>Failed to load integration</AlertTitle>
      <AlertDescription>
        An error occurred while loading the {service} integration. Try
        refreshing the page.
      </AlertDescription>
    </Alert>
  );
}
