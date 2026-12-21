"use client";

import { useNow } from "@/app/_hooks/use-now";
import { format, formatDistance } from "date-fns";

type RelativeTimeProps = {
  date: Date;
};

/** How long ago it was, with the exact time in the reader's time zone on hover. */
export function RelativeTime({ date }: RelativeTimeProps) {
  // A server clock slightly ahead would otherwise read "in less than a minute".
  const now = Math.max(useNow(), date.getTime());
  return (
    <time
      dateTime={date.toISOString()}
      title={format(date, "MMM d, yyyy, h:mm a")}
    >
      {formatDistance(date, now, { addSuffix: true })}
    </time>
  );
}
