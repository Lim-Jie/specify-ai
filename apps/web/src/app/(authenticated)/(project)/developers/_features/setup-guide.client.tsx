"use client";

import { CreateProjectDialog } from "@/app/(authenticated)/_features/sidebar/project/create-project-dialog.client";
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
import type { GuideProject } from "../_types/guide-project";
import { AddLinkScene } from "./scenes/add-link-scene.client";
import { CreateProjectScene } from "./scenes/create-project-scene.client";
import { VisitSiteScene } from "./scenes/visit-site-scene.client";

type SetupGuideProps = {
  title: string;
  project: GuideProject;
  /** The domain that the drawings type. */
  domain: string;
  /** Where the dashboard runs, as the site reaches it. */
  origin: string;
  /** What each step says that depends on where the site runs. */
  server: React.ReactNode;
  addLink: React.ReactNode;
  usage: React.ReactNode;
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
  server,
  addLink,
  usage,
  address,
  children,
}: SetupGuideProps) {
  const url = new URL(getSpecifyUrl(domain));

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <h1 className="text-xl font-semibold">{title}</h1>
      <GuideSteps>
        <GuideStep
          title="Create a project"
          sentence={
            <>
              Use {project.name}, or{" "}
              <CreateProjectDialog>
                <button
                  type="button"
                  className={`cursor-pointer ${GUIDE_LINK}`}
                >
                  create a project
                </button>
              </CreateProjectDialog>
              .
            </>
          }
        >
          <CreateProjectScene project={project} domain={domain} />
          <p className="text-xs text-muted-foreground">{server}</p>
        </GuideStep>
        <GuideStep title="Add your site's link" sentence={addLink}>
          <AddLinkScene projectName={project.name} domain={domain} />
        </GuideStep>
        <GuideStep
          title="Install"
          sentence="The HTML version needs no install."
        >
          <CodeSnippet language="Shell" code={SPECIFY_INSTALL_COMMAND} />
        </GuideStep>
        <GuideStep title="Example usage" sentence={usage}>
          <InstallSnippet publicId={project.publicId} origin={origin} />
        </GuideStep>
        <GuideStep
          title="Visit your site"
          sentence={
            <>
              Open {address} and type your{" "}
              <Link href="/users" className={GUIDE_LINK}>
                PIN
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
