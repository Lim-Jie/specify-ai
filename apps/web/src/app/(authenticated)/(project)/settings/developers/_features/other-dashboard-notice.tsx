import { Alert, AlertDescription } from "@workspace/ui/components/alert";
import { Info } from "lucide-react";
import Link from "next/link";
import { GUIDE_COLUMN, GUIDE_LINK } from "../_components/guide-text";
import {
  getDashboardHosting,
  type Hosting,
} from "../_helpers/get-guide-addresses";

const GUIDE_TARGETS: Record<Hosting, string> = {
  cloud: "the cloud",
  "self-hosted": "a server of your own",
  local: "a dashboard on your computer",
};

const GUIDE_LABELS: Record<Hosting, string> = {
  cloud: "Cloud",
  "self-hosted": "Self-hosted",
  local: "Local",
};

type OtherDashboardNoticeProps = {
  /** Who runs the dashboard the guide is about. */
  guide: Hosting;
  /** The origin of the dashboard showing the guide. */
  dashboardOrigin: string;
};

/**
 * Warns that the guide's code will not work with this dashboard's projects,
 * since they live on another dashboard, and points to the guide that will.
 */
export function OtherDashboardNotice({
  guide,
  dashboardOrigin,
}: OtherDashboardNoticeProps) {
  const dashboard = getDashboardHosting(dashboardOrigin);
  if (!dashboard || dashboard === guide) return null;

  const where: Record<Hosting, string> = {
    cloud: "in the cloud",
    "self-hosted": `on ${new URL(dashboardOrigin).host}`,
    local: "on your computer",
  };

  return (
    <Alert className={`w-auto ${GUIDE_COLUMN}`}>
      <Info />
      <AlertDescription>
        <p>
          This code is for {GUIDE_TARGETS[guide]}, but this dashboard runs{" "}
          {where[dashboard]}, so its projects do not exist there. For code that
          works with this dashboard, see{" "}
          <Link
            href={`/settings/developers/${dashboard}`}
            className={GUIDE_LINK}
          >
            {GUIDE_LABELS[dashboard]}
          </Link>
          .
        </p>
      </AlertDescription>
    </Alert>
  );
}
