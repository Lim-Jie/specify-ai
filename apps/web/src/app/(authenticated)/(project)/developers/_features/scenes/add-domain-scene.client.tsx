"use client";

import { CircleCheckIcon } from "lucide-react";
import type { CursorStop } from "../../_helpers/scene-timeline";
import { DashboardWindow } from "./dashboard-window.client";
import { MockField } from "./mock-field.client";
import { Popped, Pressed } from "./scene-parts.client";
import { SceneStage } from "./scene-stage.client";

const FOCUS_DOMAIN = 900;
const DOMAIN = { from: 1200, until: 2000 };
const UPDATE = 2900;
const RESET = 5200;
const DURATION = 5900;

const CURSOR_PATH: CursorStop[] = [
  { target: "rest", at: 0 },
  { target: "domain", at: FOCUS_DOMAIN, isPress: true },
  { target: "update", at: UPDATE, isPress: true },
  { target: "rest", at: DURATION },
];

type AddDomainSceneProps = {
  projectName: string;
  domain: string;
  /** Where the dashboard runs, without the protocol. */
  dashboardHost: string;
};

export function AddDomainScene({
  projectName,
  domain,
  dashboardHost,
}: AddDomainSceneProps) {
  return (
    <SceneStage
      caption={`On the Settings page, ${domain} is typed into the Domain field and saved with Update.`}
      duration={DURATION}
      finishedAt={RESET - 200}
      cursorPath={CURSOR_PATH}
    >
      <DashboardWindow
        page="Settings"
        projectName={projectName}
        host={dashboardHost}
      >
        <div className="mx-auto flex max-w-72 flex-col gap-4 rounded-md border p-4">
          <div className="flex flex-col gap-1.5">
            <span className="font-medium">Project name</span>
            <span className="h-7 truncate rounded-md border border-input px-2 py-1.5 dark:bg-input/30">
              {projectName}
            </span>
          </div>
          <MockField
            label="Domain"
            placeholder="client.com"
            target="domain"
            text={domain}
            typing={DOMAIN}
            focus={{ from: FOCUS_DOMAIN, until: UPDATE }}
            clearedAt={RESET}
          />
          <Pressed
            at={UPDATE}
            target="update"
            className="self-end rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground"
          >
            Update
          </Pressed>
        </div>
        <Popped
          from={UPDATE + 300}
          until={RESET}
          className="absolute right-3 bottom-3 flex items-center gap-1.5 rounded-md border bg-popover px-3 py-2 font-medium text-popover-foreground shadow-md"
        >
          <CircleCheckIcon className="size-3" />
          Project updated
        </Popped>
        <span data-target="rest" className="absolute top-3/4 left-1/4" />
      </DashboardWindow>
    </SceneStage>
  );
}
