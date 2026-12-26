"use client";

import { CardMetric } from "@/app/_components/card-metric";
import { SiteUrlLink } from "@/app/_domains/project/_components/site-url-link";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import {
  formatTokens,
  formatUsd,
} from "@/app/_domains/voice/_helpers/format-usage";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { CONSOLE_GRID } from "../_components/console-grid";
import type { ListProjectSummariesOutput } from "../_services/list-project-summaries";

type Project = ListProjectSummariesOutput[number];

type ProjectCardsProps = {
  projects: Project[];
};

export function ProjectCards({ projects }: ProjectCardsProps) {
  const { setActiveProject } = useActiveProject();
  const router = useRouter();

  return (
    <ul className={CONSOLE_GRID}>
      {projects.map((project) => (
        <li key={project.id}>
          <ProjectCard
            project={project}
            onOpen={() => {
              setActiveProject(project.id);
              router.push("/home");
            }}
          />
        </li>
      ))}
    </ul>
  );
}

type ProjectCardProps = {
  project: Project;
  onOpen: () => void;
};

// The whole card opens the Project, but a link cannot sit inside a button: the
// button's ::after covers the card, and the site link is raised above it.
function ProjectCard({ project, onOpen }: ProjectCardProps) {
  return (
    <div className="group relative flex w-full flex-col gap-5 rounded-xl border bg-card p-5 transition-[box-shadow,border-color] hover:border-foreground/20 hover:shadow-sm has-[button:focus-visible]:border-ring has-[button:focus-visible]:ring-[3px] has-[button:focus-visible]:ring-ring/50">
      <span className="flex w-full items-start justify-between gap-3">
        <span className="min-w-0">
          <button
            type="button"
            onClick={onOpen}
            className="block max-w-full cursor-pointer truncate text-left font-medium outline-none after:absolute after:inset-0 after:rounded-xl"
          >
            {project.name}
          </button>
          <SiteUrlLink
            siteUrl={project.siteUrl}
            className="relative z-10 block w-fit max-w-full truncate text-xs text-muted-foreground"
          />
        </span>
        <ArrowRight
          className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </span>
      <span className="grid w-full grid-cols-4 gap-2">
        <CardMetric label="Comments" value={project.feedbackCount} />
        <CardMetric label="Users" value={project.reviewerCount} />
        <CardMetric label="Tokens" value={formatTokens(project.tokens)} />
        <CardMetric label="Cost" value={formatUsd(project.cost)} />
      </span>
    </div>
  );
}
