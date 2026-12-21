"use client";

import { isLocalhostOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";
import { getSpecifyUrl } from "@/app/_domains/project/_helpers/specify-invite";
import { useInstanceOrigin } from "@/app/_hooks/use-instance-origin";
import Link from "next/link";
import { Code, GUIDE_LINK } from "../_components/guide-text";
import { ServerSetupLink } from "../_components/server-setup-link";
import { SiteLink } from "../_components/site-link";
import type { GuideProject } from "../_types/guide-project";
import { InstallReference } from "./install-reference";
import { SecurityHeaders } from "./security-headers";
import { SetupGuide } from "./setup-guide.client";

type StagingSiteGuideProps = {
  project: GuideProject;
};

// Stands in while this dashboard has no address that a staging site can reach.
const EXAMPLE_ORIGIN = "https://specify.example.com";
// Stands in while the Project only knows localhost.
const EXAMPLE_DOMAIN = "staging.yoursite.com";

export function StagingSiteGuide({ project }: StagingSiteGuideProps) {
  const instanceOrigin = useInstanceOrigin();
  const isDashboardLocal = isLocalhostOrigin(instanceOrigin);
  const origin = isDashboardLocal ? EXAMPLE_ORIGIN : instanceOrigin;
  const hasDomain = project.domain !== "localhost";

  return (
    <SetupGuide
      title="Set up a staging site"
      project={project}
      domain={hasDomain ? project.domain : EXAMPLE_DOMAIN}
      origin={origin}
      server={
        isDashboardLocal ? (
          <>
            A staging site cannot reach a dashboard on localhost, so{" "}
            <ServerSetupLink>set up your own server</ServerSetupLink> first.
          </>
        ) : (
          <>
            Or <ServerSetupLink>set up your own server</ServerSetupLink>.
          </>
        )
      }
      addLink={
        <>
          Set the domain in{" "}
          <Link href="/settings" className={GUIDE_LINK}>
            Settings
          </Link>
          .
        </>
      }
      usage={
        isDashboardLocal ? (
          <>
            Add it to your root layout, with your server in place of{" "}
            <Code>{EXAMPLE_ORIGIN}</Code>.
          </>
        ) : (
          "Add it to your root layout."
        )
      }
      address={
        hasDomain ? (
          <SiteLink url={getSpecifyUrl(project.domain)} />
        ) : (
          <Code>{getSpecifyUrl(EXAMPLE_DOMAIN).replace("https://", "")}</Code>
        )
      }
    >
      <InstallReference
        origin={
          <>
            Set the domain in{" "}
            <Link href="/settings" className={GUIDE_LINK}>
              Settings
            </Link>
            . It includes subdomains.
          </>
        }
      />
      <SecurityHeaders origin={origin} />
    </SetupGuide>
  );
}
