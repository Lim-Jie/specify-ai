"use client";

import { CodeSnippet } from "@/app/_components/code-snippet";
import { getSpecifyUrl } from "@/app/_domains/project/_helpers/specify-invite";
import { SPECIFY_INSTALL_COMMAND } from "@/app/_domains/project/_helpers/specify-snippets";
import { InstallSnippet } from "@/app/_domains/project/install-snippet/install-snippet.client";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/ui/components/accordion";
import Link from "next/link";
import { GUIDE_LINK, GuideStep, GuideSteps } from "../_components/guide-text";
import { ServerSetupLink } from "../_components/server-setup-link";
import type { GuideProject } from "../_types/guide-project";
import { ProjectPicker } from "./project-picker.client";
import { AddDomainScene } from "./scenes/add-domain-scene.client";
import { CreateProjectScene } from "./scenes/create-project-scene.client";
import { VisitSiteScene } from "./scenes/visit-site-scene.client";

type SetupGuideProps = {
  title: string;
  project: GuideProject;
  /** The domain that the drawings type. */
  domain: string;
  /** Where the dashboard runs, as the site reaches it. */
  origin: string;
  /** What the steps say that depends on where the site runs. */
  domainTitle: string;
  domainSentence: React.ReactNode;
  usage: string;
  visitTitle: string;
  address: React.ReactNode;
  /** What to look up, folded away under the steps. */
  children: React.ReactNode;
};

/** From no project to the first comment, the same wherever the site runs. */
export function SetupGuide({
  title,
  project,
  domain,
  origin,
  domainTitle,
  domainSentence,
  usage,
  visitTitle,
  address,
  children,
}: SetupGuideProps) {
  const url = new URL(getSpecifyUrl(domain));
  const dashboardHost = new URL(origin).host;

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <h1 className="text-xl font-semibold">{title}</h1>
      <GuideSteps>
        <GuideStep title="Create a project or link an existing one">
          <ProjectPicker />
          <CreateProjectScene
            project={project}
            domain={domain}
            dashboardHost={dashboardHost}
          />
          <p className="text-xs text-muted-foreground">
            Self-hosting? <ServerSetupLink>See GitHub</ServerSetupLink>.
          </p>
        </GuideStep>
        <GuideStep title={domainTitle} sentence={domainSentence}>
          <AddDomainScene
            projectName={project.name}
            domain={domain}
            dashboardHost={dashboardHost}
          />
        </GuideStep>
        <GuideStep title="Install the npm package">
          <CodeSnippet language="Shell" code={SPECIFY_INSTALL_COMMAND} />
        </GuideStep>
        <GuideStep title="Use the code block" sentence={usage}>
          <InstallSnippet publicId={project.publicId} origin={origin} />
        </GuideStep>
        <GuideStep
          title={visitTitle}
          sentence={
            <>
              Open {address} and enter a PIN from{" "}
              <Link href="/users" className={GUIDE_LINK}>
                Users
              </Link>
              .
            </>
          }
        >
          <VisitSiteScene
            projectName={project.name}
            host={url.host}
            suffix={`${url.pathname}${url.search}`}
          />
        </GuideStep>
      </GuideSteps>
      <Accordion type="single" collapsible className="border-y">
        <AccordionItem value="reference">
          <AccordionTrigger>Options and troubleshooting</AccordionTrigger>
          <AccordionContent>{children}</AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
