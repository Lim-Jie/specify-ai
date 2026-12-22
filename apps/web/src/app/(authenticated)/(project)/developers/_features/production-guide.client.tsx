"use client";

import { getSpecifyUrl } from "@/app/_domains/project/_helpers/specify-invite";
import Link from "next/link";
import { Code, GUIDE_LINK } from "../_components/guide-text";
import { SiteLink } from "../_components/site-link";
import type { GuideProject } from "../_types/guide-project";
import { InstallReference } from "./install-reference";
import { SecurityHeaders } from "./security-headers";
import { SetupGuide } from "./setup-guide.client";

type ProductionGuideProps = {
  project: GuideProject;
  /** Where the dashboard runs, as the site reaches it. */
  origin: string;
  /** Where browsers reach the voice server, or null when there is none. */
  voiceAddress: string | null;
  claudeStep?: React.ReactNode;
};

// Stands in while the Project only knows localhost.
const EXAMPLE_DOMAIN = "yoursite.com";

/** Specify on a site that is deployed, on a domain of its own. */
export function ProductionGuide({
  project,
  origin,
  voiceAddress,
  claudeStep,
}: ProductionGuideProps) {
  const hasDomain = project.domain !== "localhost";
  const settings = (
    <Link href="/settings" className={GUIDE_LINK}>
      Settings
    </Link>
  );

  return (
    <SetupGuide
      project={project}
      domain={hasDomain ? project.domain : EXAMPLE_DOMAIN}
      origin={origin}
      projectSentence={
        hasDomain ? (
          <>
            {project.name} runs on {project.domain}. Change it in {settings}.
          </>
        ) : (
          <>Add your domain as you create it, or later in {settings}.</>
        )
      }
      usage="Add it to your root layout, then deploy."
      visitTitle="Visit your site"
      address={
        hasDomain ? (
          <SiteLink url={getSpecifyUrl(project.domain)} />
        ) : (
          <Code>{getSpecifyUrl(EXAMPLE_DOMAIN).replace("https://", "")}</Code>
        )
      }
      claudeStep={claudeStep}
    >
      <InstallReference
        origin={<>Set the domain in {settings}. It includes subdomains.</>}
      />
      <SecurityHeaders origin={origin} voiceAddress={voiceAddress} />
    </SetupGuide>
  );
}
