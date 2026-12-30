import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";

type JiraStorageProblemProps = {
  /** What to set on the server, as a full sentence. */
  problem: string;
};

export function JiraStorageProblem({ problem }: JiraStorageProblemProps) {
  return (
    <Alert>
      <AlertTitle>Jira cannot be connected yet</AlertTitle>
      <AlertDescription>{problem}</AlertDescription>
    </Alert>
  );
}
