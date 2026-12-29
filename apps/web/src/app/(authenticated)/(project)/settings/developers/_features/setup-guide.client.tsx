"use client";

import { CodeSnippet } from "@/app/_components/code-snippet";
import { LOCAL_SITE_URL } from "@/app/_domains/project/_helpers/normalize-site-url";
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
import {
  GUIDE_COLUMN,
  GUIDE_LINK,
  GuideStep,
  GuideSteps,
} from "../_components/guide-text";
import type { GuideProject } from "../_types/guide-project";
import { ProjectPicker } from "./project-picker.client";
import { CreateProjectScene } from "./scenes/create-project-scene.client";
import { VisitSiteScene } from "./scenes/visit-site-scene.client";

type SetupGuideProps = {
  project: GuideProject;
  /** The site address that the drawings type, or empty when none is needed. */
  siteUrl: string;
  /** Where the dashboard runs, as the site reaches it. */
  origin: string;
  /** What the steps say that depends on where the site runs. */
  projectSentence: React.ReactNode;
  usage: string;
  visitTitle: string;
  address: React.ReactNode;
  /** What the voice assistant runs on, when the site's owner connects it. */
  assistantStep?: React.ReactNode;
  /** What to look up, folded away under the steps. */
  children: React.ReactNode;
};

/** From no project to the first comment, the same wherever the site runs. */
export function SetupGuide({
  project,
  siteUrl,
  origin,
  projectSentence,
  usage,
  visitTitle,
  address,
  assistantStep,
  children,
}: SetupGuideProps) {
  const url = new URL(getSpecifyUrl(siteUrl || LOCAL_SITE_URL));
  const dashboardHost = new URL(origin).host;

  return (
    <div className="flex flex-col gap-8">
      <GuideSteps>
        <GuideStep
          title="Create a project or pick one"
          sentence={projectSentence}
        >
          <ProjectPicker />
          <CreateProjectScene
            project={project}
            siteUrl={siteUrl}
            dashboardHost={dashboardHost}
          />
        </GuideStep>
        {assistantStep}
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
      <Accordion
        type="single"
        collapsible
        className={`border-y ${GUIDE_COLUMN}`}
      >
        <AccordionItem value="reference">
          <AccordionTrigger>Options and troubleshooting</AccordionTrigger>
          <AccordionContent>{children}</AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
