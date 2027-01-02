"use client";

import { formatBytes } from "@/app/_domains/video/_helpers/format-bytes";
import { formatTimecode } from "@/app/_domains/video/_helpers/format-timecode";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { cn } from "@workspace/ui/lib/utils";
import { SquarePlay } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import type { ListVideosOutput } from "../_services/list-videos";
import { VideoRowMenu } from "./video-row-menu/video-row-menu.client";

type VideosTableProps = {
  videos: ListVideosOutput;
  projectId: string;
};

type Video = ListVideosOutput[number];

export function VideosTable({ videos, projectId }: VideosTableProps) {
  const router = useRouter();

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="*:first:pl-5 *:last:pr-5 hover:bg-transparent">
            <TableHead className="w-30" />
            <TableHead>Title</TableHead>
            <TableHead>Duration</TableHead>
            <TableHead>Size</TableHead>
            <TableHead>Open feedback</TableHead>
            <TableHead>Annotations</TableHead>
            <TableHead>Uploaded</TableHead>
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {videos.map((video) => {
            const href = `/videos/${video.id}` as const;
            const isUploading = video.state === "uploading";

            return (
              <TableRow
                key={video.id}
                className="h-18 cursor-pointer *:first:pl-5 *:last:pr-5"
                onClick={() => router.push(href)}
              >
                <TableCell>
                  <VideoPoster posterUrl={video.posterUrl} />
                </TableCell>
                <TableCell className="max-w-80 min-w-40 truncate font-medium">
                  <Link
                    href={href}
                    title={video.title}
                    onClick={(event) => event.stopPropagation()}
                    className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {video.title}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground tabular-nums">
                  {isUploading ? "Uploading" : formatDuration(video)}
                </TableCell>
                <TableCell className="text-muted-foreground tabular-nums">
                  {isUploading ? "Uploading" : formatBytes(video.size)}
                </TableCell>
                <TableCell className="text-muted-foreground tabular-nums">
                  {video.openFeedbackCount}
                </TableCell>
                <TableCell
                  className={cn(
                    !video.annotationsOpen && "text-muted-foreground",
                  )}
                >
                  {video.annotationsOpen ? "Open" : "Closed"}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  <div className="flex flex-col">
                    <span>{video.uploadedBy ?? "Former member"}</span>
                    <span>
                      {new Date(video.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <VideoRowMenu video={video} projectId={projectId} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function formatDuration(video: Video) {
  return video.durationMs === null ? "" : formatTimecode(video.durationMs);
}

type VideoPosterProps = {
  posterUrl: string | null;
};

function VideoPoster({ posterUrl }: VideoPosterProps) {
  if (!posterUrl) {
    return (
      <div className="flex aspect-video w-20 min-w-20 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <SquarePlay className="size-5" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- Posters come from the deployment's own storage host, and image optimization is off in next.config.mjs
    <img
      src={posterUrl}
      alt=""
      className="aspect-video w-20 min-w-20 rounded-md bg-muted object-cover"
    />
  );
}
