"use client";

import { getSpecifyUrl } from "@/app/_domains/project/_helpers/specify-invite";
import { Code } from "../_components/guide-text";
import { SiteLink } from "../_components/site-link";
import type { GuideProject } from "../_types/guide-project";
import { InstallReference } from "./install-reference";
import { SetupGuide } from "./setup-guide.client";

type DevelopmentGuideProps = {
  project: GuideProject;
  /** Where the dashboard runs, as the site reaches it. */
  origin: string;
  claudeStep?: React.ReactNode;
};

/** Specify on a site that runs on localhost. */
export function DevelopmentGuide({
  project,
  origin,
  claudeStep,
}: DevelopmentGuideProps) {
  return (
    <SetupGuide
      project={project}
      domain=""
      origin={origin}
      projectSentence={
        project.domain === "localhost" ? (
          "Leave the domain empty: localhost always works."
        ) : (
          // Replacing it would switch Specify off on the site that is online.
          <>
            {project.name} already uses {project.domain}. Keep it: localhost
            works too.
          </>
        )
      }
      usage="Add it to your root layout."
      visitTitle="Visit your localhost site"
      address={<SiteLink url={getSpecifyUrl("localhost")} />}
      claudeStep={claudeStep}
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
