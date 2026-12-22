import { ConsolePage } from "./_features/console-page.client";

export default function Page() {
  // The voice assistant falls back on a Claude Code sign-in only outside
  // production, on the computer Specify runs on.
  return (
    <ConsolePage showsClaudeSignIn={process.env.NODE_ENV !== "production"} />
  );
}
