"use client";

import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { isComposing } from "@workspace/widget-core";

type ProjectNameStepProps = {
  name: string;
  onNameChange: (name: string) => void;
  onNext: () => void;
};

export function ProjectNameStep({
  name,
  onNameChange,
  onNext,
}: ProjectNameStepProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">
          What&apos;s your project called?
        </h1>
        <p className="text-base text-muted-foreground">
          A project represents the client website where you&apos;ll collect
          feedback.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="project-name" className="text-base font-medium">
          Project name
        </label>
        <Input
          id="project-name"
          placeholder="Client Site XYZ"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !isComposing(e.nativeEvent) &&
              name.trim()
            ) {
              onNext();
            }
          }}
          autoFocus
        />
      </div>

      <Button onClick={onNext} disabled={!name.trim()} className="self-end">
        Continue
      </Button>
    </div>
  );
}
