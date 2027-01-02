"use client";

import { Button } from "@workspace/ui/components/button";

const NEXT_STEPS = [
  "Deploy your website with the widget installed",
  "Invite your first reviewer from the dashboard",
  "Start collecting feedback",
];

type NextStepsStepProps = {
  onFinish: () => void;
};

export function NextStepsStep({ onFinish }: NextStepsStepProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">You&apos;re all set</h1>
        <p className="text-base text-muted-foreground">
          Your project is ready. Here&apos;s what to do next.
        </p>
      </div>

      <ol className="flex flex-col divide-y rounded-lg border text-base">
        {NEXT_STEPS.map((step, index) => (
          <li key={step} className="flex gap-3 px-4 py-3">
            <span className="text-muted-foreground tabular-nums" aria-hidden>
              {index + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>

      <Button onClick={onFinish} className="w-full">
        Go to dashboard
      </Button>
    </div>
  );
}
