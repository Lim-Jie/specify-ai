"use client";

import { Check, Copy, FolderOpen, Plus, X } from "lucide-react";
import type { CursorStop } from "../../_helpers/scene-timeline";
import type { GuideProject } from "../../_types/guide-project";
import { DashboardWindow } from "./dashboard-window.client";
import { MockField } from "./mock-field.client";
import { Popped, Pressed, Shown } from "./scene-parts.client";
import { SceneStage } from "./scene-stage.client";

const OPEN_MENU = 900;
const OPEN_DIALOG = 1800;
// The menu is gone before the dialog comes up.
const DIALOG_IN = OPEN_DIALOG + 200;
const NAME = { from: 2400, until: 2950 };
const SITE_URL = { from: 3250, until: 3850 };
const CREATE = 4700;
const RESET = 7100;
const DURATION = 7800;

const CURSOR_PATH: CursorStop[] = [
  { target: "rest", at: 0 },
  { target: "switcher", at: OPEN_MENU, isPress: true },
  { target: "create", at: OPEN_DIALOG, isPress: true },
  { target: "aside", at: NAME.until },
  { target: "submit", at: CREATE, isPress: true },
  { target: "rest", at: DURATION },
];

type CreateProjectSceneProps = {
  project: GuideProject;
  /** The address the site of the example runs on, or empty to leave it out. */
  siteUrl: string;
  /** Where the dashboard runs, without the protocol. */
  dashboardHost: string;
};

export function CreateProjectScene({
  project,
  siteUrl,
  dashboardHost,
}: CreateProjectSceneProps) {
  return (
    <SceneStage
      caption={
        siteUrl
          ? `The project menu at the top opens the New project dialog. It takes a name and the site address ${siteUrl}, and returns a Project ID.`
          : "The project menu at the top opens the New project dialog. It takes a name, leaves the optional site address empty, and returns a Project ID."
      }
      duration={DURATION}
      finishedAt={RESET - 200}
      cursorPath={CURSOR_PATH}
    >
      <DashboardWindow
        page="Home"
        projectName="Acme"
        host={dashboardHost}
        overlay={
          <>
            <Shown
              from={DIALOG_IN}
              until={RESET}
              className="absolute inset-0 bg-foreground/15 dark:bg-background/60"
            />
            <div className="absolute inset-0 grid place-items-center">
              <Popped
                from={DIALOG_IN}
                until={CREATE + 160}
                className="col-start-1 row-start-1 flex w-64 flex-col gap-3 rounded-md border bg-background p-4 shadow-lg"
              >
                <DialogTitle>New project</DialogTitle>
                <MockField
                  label="Project name"
                  placeholder="Client Site XYZ"
                  text={project.name}
                  typing={NAME}
                  focus={{
                    from: DIALOG_IN,
                    until: siteUrl ? SITE_URL.from - 160 : CREATE,
                  }}
                  clearedAt={RESET}
                />
                <MockField
                  label="Site address"
                  hint="Optional"
                  placeholder="https://client.com"
                  text={siteUrl}
                  typing={SITE_URL}
                  // Left empty, it never takes the focus.
                  focus={
                    siteUrl
                      ? { from: SITE_URL.from - 160, until: CREATE }
                      : { from: CREATE, until: CREATE }
                  }
                  clearedAt={RESET}
                />
                <Pressed
                  at={CREATE}
                  target="submit"
                  className="self-end rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground"
                >
                  Create project
                </Pressed>
              </Popped>
              <Popped
                from={CREATE + 260}
                until={RESET}
                className="col-start-1 row-start-1 flex w-64 flex-col gap-3 rounded-md border bg-background p-4 shadow-lg"
              >
                <DialogTitle>Project created</DialogTitle>
                <div className="flex items-center gap-2 rounded-md border bg-muted p-2 font-mono text-[10px]">
                  <span className="min-w-0 flex-1 truncate">
                    {project.publicId}
                  </span>
                  <Copy className="size-3 shrink-0" />
                </div>
                <span className="rounded-md bg-primary py-1.5 text-center font-medium text-primary-foreground">
                  Done
                </span>
              </Popped>
            </div>
          </>
        }
      >
        <HomeContent />
        <ProjectMenu />
      </DashboardWindow>
      <span data-target="rest" className="absolute top-3/5 left-2/3" />
      <span data-target="aside" className="absolute top-4/5 left-1/2" />
    </SceneStage>
  );
}

function HomeContent() {
  return (
    <div className="flex h-full gap-3">
      <div className="flex flex-2 flex-col justify-between rounded-md border p-3">
        <span className="h-2 w-20 rounded-full bg-muted" />
        <div className="flex h-24 items-end gap-2 border-b">
          {["h-8", "h-14", "h-20", "h-11", "h-16", "h-6"].map((height) => (
            <span
              key={height}
              className={`flex-1 rounded-t-sm bg-muted ${height}`}
            />
          ))}
        </div>
        <span className="h-2 w-2/3 rounded-full bg-muted" />
        <span className="h-2 w-1/2 rounded-full bg-muted" />
      </div>
      <div className="flex flex-1 flex-col gap-3 rounded-md border p-3">
        <span className="h-2 w-2/3 rounded-full bg-muted" />
        <span className="size-16 self-center rounded-full border-8 border-muted" />
        <span className="h-2 w-full rounded-full bg-muted" />
        <span className="h-2 w-3/4 rounded-full bg-muted" />
      </div>
    </div>
  );
}

function ProjectMenu() {
  return (
    <Popped
      from={OPEN_MENU + 40}
      until={OPEN_DIALOG + 40}
      className="absolute -top-1 left-7 flex w-40 flex-col rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
    >
      <span className="px-2 py-1 font-medium">Projects</span>
      <span className="flex items-center gap-2 px-2 py-1">
        <FolderOpen className="size-3 text-muted-foreground" />
        <span className="flex-1">Acme</span>
        <Check className="size-3 text-muted-foreground" />
      </span>
      <span className="-mx-1 my-1 border-t" />
      <Pressed
        at={OPEN_DIALOG}
        target="create"
        className="relative flex items-center gap-2 px-2 py-1"
      >
        <Shown
          from={OPEN_DIALOG - 280}
          until={RESET}
          className="absolute inset-0 rounded-sm bg-accent"
        />
        <Plus className="relative size-3 text-muted-foreground" />
        <span className="relative">Create project</span>
      </Pressed>
    </Popped>
  );
}

type DialogTitleProps = {
  children: React.ReactNode;
};

function DialogTitle({ children }: DialogTitleProps) {
  return (
    <span className="flex items-center justify-between text-xs font-semibold">
      {children}
      <X className="size-3 text-muted-foreground" />
    </span>
  );
}
