"use client";

import { SiteUrlLink } from "@/app/_domains/project/_components/site-url-link";
import { isLocalhostOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";
import { LOCAL_SITE_URL } from "@/app/_domains/project/_helpers/normalize-site-url";
import { getSpecifyUrl } from "@/app/_domains/project/_helpers/specify-invite";
import { Code, GUIDE_LINK } from "../_components/guide-text";
import { SiteLink } from "../_components/site-link";
import type { GuideProject } from "../_types/guide-project";
import { InstallReference } from "./install-reference";
import { SetupGuide } from "./setup-guide.client";

type DevelopmentGuideProps = {
  project: GuideProject;
  /** Where the dashboard runs, as the site reaches it. */
  origin: string;
  assistantStep?: React.ReactNode;
};

/** Specify on a site that runs on localhost. */
export function DevelopmentGuide({
  project,
  origin,
  assistantStep,
}: DevelopmentGuideProps) {
  const isLocal = isLocalhostOrigin(project.siteUrl);

  return (
    <SetupGuide
      project={project}
      siteUrl=""
      origin={origin}
      projectSentence={
        isLocal ? (
          "Leave the site address empty: localhost always works."
        ) : (
          // Replacing it would switch Specify off on the site that is online.
          <>
            {project.name} already uses{" "}
            <SiteUrlLink siteUrl={project.siteUrl} className={GUIDE_LINK} />.
            Keep it: localhost works too.
          </>
        )
      }
      usage="Add it to your root layout."
      visitTitle="Visit your localhost site"
      address={
        <SiteLink
          url={getSpecifyUrl(isLocal ? project.siteUrl : LOCAL_SITE_URL)}
        />
      }
      assistantStep={assistantStep}
    >
      <InstallReference
        origin={
          <>
            Open the site on <Code>localhost</Code>, not on an address such as{" "}
            <Code>192.168.1.20</Code>.
          </>
        }
      />
    </SetupGuide>
  );
}
