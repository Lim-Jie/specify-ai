"use client";

import { getSpecifyUrl } from "@/app/_domains/project/_helpers/specify-invite";
import { useInstanceOrigin } from "@/app/_hooks/use-instance-origin";
import Link from "next/link";
import { Code, GUIDE_LINK } from "../_components/guide-text";
import { ServerSetupLink } from "../_components/server-setup-link";
import { SiteLink } from "../_components/site-link";
import type { GuideProject } from "../_types/guide-project";
import { InstallReference } from "./install-reference";
import { SetupGuide } from "./setup-guide.client";

type LocalSiteGuideProps = {
  project: GuideProject;
};

export function LocalSiteGuide({ project }: LocalSiteGuideProps) {
  const origin = useInstanceOrigin();

  return (
    <SetupGuide
      title="Set up a local site"
      project={project}
      domain="localhost"
      origin={origin}
      server={
        <>
          Or <ServerSetupLink>set up your own server</ServerSetupLink>.
        </>
      }
      addLink={
        <>
          Set it in{" "}
          <Link href="/settings" className={GUIDE_LINK}>
            Settings
          </Link>
          , or skip this: localhost already works.
        </>
      }
      usage="Add it to your root layout."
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
