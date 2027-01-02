"use client";

import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { isComposing } from "@workspace/widget-core";
import { Loader2 } from "lucide-react";

type WebsiteUrlStepProps = {
  siteUrl: string;
  onSiteUrlChange: (siteUrl: string) => void;
  onBack: () => void;
  onNext: () => void;
  isPending: boolean;
  error: string | null;
};

export function WebsiteUrlStep({
  siteUrl,
  onSiteUrlChange,
  onBack,
  onNext,
  isPending,
  error,
}: WebsiteUrlStepProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">
          What&apos;s the website&apos;s address?
        </h1>
        <p className="text-base text-muted-foreground">
          The site where you&apos;ll install the feedback widget. It also works
          on the site&apos;s subdomains.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="project-site-url" className="text-base font-medium">
          Site address
        </label>
        <Input
          id="project-site-url"
          placeholder="https://client.com"
          value={siteUrl}
          onChange={(e) => onSiteUrlChange(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !isComposing(e.nativeEvent) &&
              siteUrl.trim()
            ) {
              onNext();
            }
          }}
          disabled={isPending}
          autoFocus
        />
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>

      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={onBack} disabled={isPending}>
          Back
        </Button>
        <Button onClick={onNext} disabled={!siteUrl.trim() || isPending}>
          {isPending ? (
            <>
              <Loader2 className="animate-spin" />
              Creating project
            </>
          ) : (
            "Continue"
          )}
        </Button>
      </div>
    </div>
  );
}
