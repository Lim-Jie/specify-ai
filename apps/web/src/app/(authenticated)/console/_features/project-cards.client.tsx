"use client";

import { CardMetric } from "@/app/_components/card-metric";
import { SiteUrlLink } from "@/app/_domains/project/_components/site-url-link";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import {
  formatTokens,
  formatCost,
} from "@/app/_domains/voice/_helpers/format-usage";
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
    <div className="relative flex w-full flex-col gap-5 rounded-xl border bg-card p-6 transition-colors hover:border-foreground/25">
      <div className="flex min-w-0 flex-col">
        <button
          type="button"
          onClick={onOpen}
          className="max-w-full cursor-pointer self-start truncate text-left text-lg font-semibold outline-none after:absolute after:inset-0 after:rounded-xl after:ring-ring focus-visible:after:ring-2"
        >
          {project.name}
        </button>
        <SiteUrlLink
          siteUrl={project.siteUrl}
          className="relative z-10 w-fit max-w-full truncate text-sm text-muted-foreground"
        />
      </div>
      <div className="grid grid-cols-4 gap-2">
        <CardMetric label="Comments" value={project.feedbackCount} />
        <CardMetric label="Users" value={project.reviewerCount} />
        <CardMetric label="Tokens" value={formatTokens(project.tokens)} />
        <CardMetric label="Cost" value={formatCost(project)} />
      </div>
    </div>
  );
}
