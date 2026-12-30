"use client";

import { SiteUrlLink } from "@/app/_domains/project/_components/site-url-link";
import { isLocalhostOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";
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
  assistantStep?: React.ReactNode;
};

// Stands in while the Project only knows localhost.
const EXAMPLE_SITE_URL = "https://yoursite.com";

/** Specify on a site that is deployed, on a domain of its own. */
export function ProductionGuide({
  project,
  origin,
  voiceAddress,
  assistantStep,
}: ProductionGuideProps) {
  const isOnline = !isLocalhostOrigin(project.siteUrl);
  const settings = (
    <Link href="/settings" className={GUIDE_LINK}>
      Settings
    </Link>
  );

  return (
    <SetupGuide
      project={project}
      siteUrl={isOnline ? project.siteUrl : EXAMPLE_SITE_URL}
      origin={origin}
      projectSentence={
        isOnline ? (
          <>
            {project.name} runs on{" "}
            <SiteUrlLink siteUrl={project.siteUrl} className={GUIDE_LINK} />.
            Change it in {settings}.
          </>
        ) : (
          <>
            Add your site&apos;s address as you create it, or later in{" "}
            {settings}.
          </>
        )
      }
      usage="Add it to your root layout, then deploy."
      visitTitle="Visit your site"
      address={
        isOnline ? (
          <SiteLink url={getSpecifyUrl(project.siteUrl)} />
        ) : (
          <Code>{getSpecifyUrl(EXAMPLE_SITE_URL)}</Code>
        )
      }
      assistantStep={assistantStep}
    >
      <InstallReference
        origin={
          <>Set the site address in {settings}. It includes subdomains.</>
        }
      />
      <SecurityHeaders origin={origin} voiceAddress={voiceAddress} />
    </SetupGuide>
  );
}
