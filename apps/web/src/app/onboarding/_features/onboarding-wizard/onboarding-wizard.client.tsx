"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation } from "@tanstack/react-query";
import * as React from "react";
import { NextStepsStep } from "../complete-onboarding/next-steps-step.client";
import { ProjectNameStep } from "../create-project/project-name-step.client";
import { WebsiteUrlStep } from "../create-project/website-url-step.client";
import { InstallSnippetStep } from "./install-snippet-step.client";
import { Stepper } from "./step-indicator.client";

const INSTALL_STEP = 2;

type OnboardingWizardProps = {
  /** Of a set-up that was left before its end, which goes on from there. */
  createdProjectId: string | null;
};

export function OnboardingWizard({ createdProjectId }: OnboardingWizardProps) {
  const trpc = useTRPC();

  const [currentStep, setCurrentStep] = React.useState(
    createdProjectId ? INSTALL_STEP : 0,
  );
  const [name, setName] = React.useState("");
  const [siteUrl, setSiteUrl] = React.useState("");
  const [projectId, setProjectId] = React.useState(createdProjectId);
  const [error, setError] = React.useState<string | null>(null);

  const createProject = useMutation(
    trpc.onboarding.createProject.mutationOptions({
      onSuccess: (result) => {
        // publicId is always available (even on a refresh where the project
        // already exists), so the install step is always reachable.
        setProjectId(result.publicId);
        setCurrentStep(INSTALL_STEP);
      },
      onError: (err) => {
        setError(err.message || "Something went wrong. Please try again.");
      },
    }),
  );

  const completeOnboarding = useMutation(
    trpc.onboarding.complete.mutationOptions({
      onSuccess: () => {
        window.location.assign("/inbox");
      },
    }),
  );

  const handleCreateProject = () => {
    setError(null);
    createProject.mutate({ name: name.trim(), siteUrl: siteUrl.trim() });
  };

  const handleFinish = () => {
    completeOnboarding.mutate();
  };

  return (
    <div className="flex flex-col gap-8">
      {currentStep < 3 && <Stepper currentStep={currentStep} />}

      <div className="rounded-xl border bg-card p-6 sm:p-8">
        {currentStep === 0 && (
          <ProjectNameStep
            name={name}
            onNameChange={setName}
            onNext={() => setCurrentStep(1)}
          />
        )}

        {currentStep === 1 && (
          <WebsiteUrlStep
            siteUrl={siteUrl}
            onSiteUrlChange={setSiteUrl}
            onBack={() => setCurrentStep(0)}
            onNext={handleCreateProject}
            isPending={createProject.isPending}
            error={error}
          />
        )}

        {currentStep === INSTALL_STEP && projectId && (
          <InstallSnippetStep
            projectId={projectId}
            onNext={() => setCurrentStep(3)}
          />
        )}

        {currentStep === 3 && <NextStepsStep onFinish={handleFinish} />}
      </div>
    </div>
  );
}
