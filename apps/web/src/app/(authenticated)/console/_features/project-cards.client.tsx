"use client";

import { CardMetric } from "@/app/_components/card-metric";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import {
  formatRinggit,
  formatTokens,
} from "@/app/_domains/voice/_helpers/format-usage";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import type { GetUsageOverviewOutput } from "../_services/get-usage-overview";

type Project = GetUsageOverviewOutput["projects"][number];

type ProjectCardsProps = {
  projects: Project[];
};

export function ProjectCards({ projects }: ProjectCardsProps) {
  const { setActiveProject } = useActiveProject();
  const router = useRouter();

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">
        Projects{" "}
        <span className="text-muted-foreground tabular-nums">
          {projects.length}
        </span>
      </h2>
      {projects.length === 0 ? (
        <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
          No projects yet.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <li key={project.id}>
              <ProjectCard
                project={project}
                onOpen={() => {
                  setActiveProject(project.id);
                  router.push("/inbox");
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type ProjectCardProps = {
  project: Project;
  onOpen: () => void;
};

function ProjectCard({ project, onOpen }: ProjectCardProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex w-full cursor-pointer flex-col gap-5 rounded-xl border bg-card p-5 text-left transition-[box-shadow,border-color] hover:border-foreground/20 hover:shadow-sm"
    >
      <span className="flex w-full items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block truncate font-medium">{project.name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {project.domain}
          </span>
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
        <CardMetric label="Est. cost" value={formatRinggit(project.cost)} />
      </span>
    </button>
  );
}
