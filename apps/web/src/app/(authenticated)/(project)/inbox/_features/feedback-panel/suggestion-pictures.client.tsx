"use client";

import { ImageOff } from "lucide-react";
import { ScreenshotDialog } from "./screenshot-dialog.client";

type SuggestionPicturesProps = {
  beforeUrl: string | null;
  afterUrl: string | null;
};

/** Takes the place of the Screenshot on a Feedback with suggested changes. */
export function SuggestionPictures({
  beforeUrl,
  afterUrl,
}: SuggestionPicturesProps) {
  return (
    // One above the other, each the full width, so a change is big enough to see.
    <div className="flex flex-col gap-4">
      <SuggestionPicture
        label="Before"
        src={beforeUrl}
        alt="Page before the suggested changes"
      />
      <SuggestionPicture
        label="After"
        src={afterUrl}
        alt="Page with the suggested changes"
      />
    </div>
  );
}

type SuggestionPictureProps = {
  label: string;
  src: string | null;
  alt: string;
};

function SuggestionPicture({ label, src, alt }: SuggestionPictureProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <h4 className="text-xs font-medium text-muted-foreground uppercase">
        {label}
      </h4>
      {src ? (
        <ScreenshotDialog src={src} alt={alt} overlay={null} />
      ) : (
        <div className="flex flex-1 items-center justify-center gap-2 rounded-md border border-dashed py-6 text-xs text-muted-foreground">
          <ImageOff className="size-4 opacity-50" />
          No picture captured
        </div>
      )}
    </div>
  );
}
