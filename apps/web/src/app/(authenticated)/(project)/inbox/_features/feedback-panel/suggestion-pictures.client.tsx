"use client";

import { cn } from "@workspace/ui/lib/utils";
import { ImageOff } from "lucide-react";
import { ScreenshotDialog } from "./screenshot-dialog.client";

type SuggestionPicturesProps = {
  beforeUrls: string[];
  afterUrls: string[];
};

/** Takes the place of the Screenshot on a Feedback with suggested changes. */
export function SuggestionPictures({
  beforeUrls,
  afterUrls,
}: SuggestionPicturesProps) {
  // With nothing to compare it to, a picture keeps the full width.
  const isPair = beforeUrls.length > 0 && afterUrls.length > 0;

  return (
    // Side by side from the width that gives the panel its own second column.
    // Below it, on a phone above all, two would be hard to read, so they stack.
    <div
      className={cn(
        "grid grid-cols-1 items-start gap-4",
        isPair && "lg:grid-cols-2",
      )}
    >
      <PictureColumn
        label="Before"
        urls={beforeUrls}
        alt="Page before the suggested changes"
      />
      <PictureColumn
        label="After"
        urls={afterUrls}
        alt="Page with the suggested changes"
      />
    </div>
  );
}

type PictureColumnProps = {
  label: string;
  urls: string[];
  alt: string;
};

function PictureColumn({ label, urls, alt }: PictureColumnProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <h4 className="text-xs font-medium text-muted-foreground uppercase">
        {label}
      </h4>
      {urls.length > 0 ? (
        <div className="flex flex-col gap-4">
          {urls.map((url) => (
            <ScreenshotDialog key={url} src={url} alt={alt} overlay={null} />
          ))}
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 rounded-md border border-dashed py-6 text-xs text-muted-foreground">
          <ImageOff className="size-4 opacity-50" />
          No picture captured
        </div>
      )}
    </div>
  );
}
