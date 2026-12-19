"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { AlertTriangleIcon } from "lucide-react";

/** Shown only while the instance lacks what a conversation needs. */
export function VoiceServerNotice() {
  const trpc = useTRPC();
  const { data: settings } = useQuery(
    trpc.admin.voice.getSettings.queryOptions(),
  );

  if (!settings || settings.isVoiceServerConfigured) return null;

  return (
    <Alert variant="destructive">
      <AlertTriangleIcon />
      <AlertTitle>The voice server is not set up</AlertTitle>
      <AlertDescription>
        Set LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET and
        VOICE_SERVICE_SECRET on this instance. Until then, reviewers can type
        comments but not talk.
      </AlertDescription>
    </Alert>
  );
}
