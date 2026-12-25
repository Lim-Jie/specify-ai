import { Button } from "@workspace/ui/components/button";

type TokenActionFormProps = {
  action: string;
  token: string;
  label: string;
};

// A plain form: the change happens on the POST of the button, never on the GET
// of the page, since mail scanners open every link of an email.
export function TokenActionForm({
  action,
  token,
  label,
}: TokenActionFormProps) {
  return (
    <form method="post" action={action} className="flex justify-center">
      <input type="hidden" name="token" value={token} />
      <Button type="submit" className="h-12 min-w-36 px-8 text-base">
        {label}
      </Button>
    </form>
  );
}
