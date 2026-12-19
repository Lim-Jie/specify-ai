"use client";

import { LIVE_REFRESH_MS, useLiveRefresh } from "@/app/_hooks/use-live-refresh";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";

/** Keeps the usage figures and the plan limits up to date. Renders nothing. */
export function VoiceLiveUpdates() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const { data: activity } = useQuery(
    trpc.admin.voice.getActivity.queryOptions(undefined, {
      refetchInterval: LIVE_REFRESH_MS,
    }),
  );

  useLiveRefresh(activity, () => {
    void queryClient.invalidateQueries({
      queryKey: trpc.admin.voice.getUsage.pathKey(),
    });
    void queryClient.invalidateQueries({
      queryKey: trpc.admin.voice.getSettings.queryKey(),
    });
  });

  return null;
}
