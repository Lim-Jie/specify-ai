"use client";

import { getSpecifyUrl } from "@/app/_domains/project/_helpers/specify-invite";
import { useInstanceOrigin } from "@/app/_hooks/use-instance-origin";
import Link from "next/link";
import { Code, GUIDE_LINK } from "../_components/guide-text";
import { SiteLink } from "../_components/site-link";
import { getGuideOrigin } from "../_helpers/get-guide-origin";
import type { GuideProject } from "../_types/guide-project";
import { InstallReference } from "./install-reference";
import { SetupGuide } from "./setup-guide.client";

type LocalSiteGuideProps = {
  project: GuideProject;
};

export function LocalSiteGuide({ project }: LocalSiteGuideProps) {
  const origin = getGuideOrigin(useInstanceOrigin());

  return (
    <SetupGuide
      title="Set up a local site"
      project={project}
      domain="localhost"
      origin={origin}
      domainTitle="Add localhost in your dashboard"
      domainSentence={
        project.domain === "localhost" ? (
          <>
            Set the domain in{" "}
            <Link href="/settings" className={GUIDE_LINK}>
              Settings
            </Link>
            .
          </>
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
