"use client";

import { FADE, type CursorStop } from "../../_helpers/scene-timeline";
import { Caret, Shown, TypedText } from "./scene-parts.client";
import { SceneStage } from "./scene-stage.client";
import { CommentFlag, PinBox, Widget } from "./widget-mock.client";

const FOCUS_ADDRESS = 700;
const TYPING = { from: 900, until: 1450 };
const ENTER = 1700;
const PIN = { from: ENTER, until: 3000 };
const TYPE_PIN = 2150;
const WIDGET_IN = 3150;
const OPEN_WIDGET = 4000;
const SELECT = 4800;
const COMMENT = 5700;
const RESET = 7300;
const DURATION = 8000;

const CURSOR_PATH: CursorStop[] = [
  { target: "rest", at: 0 },
  { target: "address", at: FOCUS_ADDRESS, isPress: true },
  { target: "rest", at: TYPE_PIN },
  { target: "widget", at: OPEN_WIDGET, isPress: true },
  { target: "select", at: SELECT, isPress: true },
  { target: "headline", at: COMMENT, isPress: true },
  { target: "rest", at: COMMENT + 1000 },
  { target: "rest", at: DURATION },
];

type VisitSiteSceneProps = {
  projectName: string;
  /** The address of the site, without the protocol. */
  host: string;
  /** What to add to it, such as `/?specify`. */
  suffix: string;
};

export function VisitSiteScene({
  projectName,
  host,
  suffix,
}: VisitSiteSceneProps) {
  return (
    <SceneStage
      caption={`${host}${suffix} asks for a PIN, then shows a button in the bottom right corner that adds a comment to the page.`}
      duration={DURATION}
      finishedAt={RESET - 200}
      cursorPath={CURSOR_PATH}
    >
      <div className="flex h-full flex-col overflow-hidden rounded-md border bg-background shadow-sm">
        <div className="flex items-center gap-3 border-b bg-sidebar px-3 py-1.5">
          <span className="flex gap-1.5">
            <span className="size-2 rounded-full bg-border" />
            <span className="size-2 rounded-full bg-border" />
            <span className="size-2 rounded-full bg-border" />
          </span>
          <span
            data-target="address"
            className="relative flex h-6 min-w-0 flex-1 items-center rounded-md border bg-background px-2.5"
          >
            <Shown
              from={FOCUS_ADDRESS}
              until={ENTER}
              className="absolute -inset-px rounded-md border border-ring ring-2 ring-ring/50"
            />
            <span className="truncate text-muted-foreground">{host}</span>
            <Shown
              from={-FADE}
              until={RESET}
              className="flex shrink-0 items-center font-medium"
            >
              <TypedText text={suffix} typing={TYPING} />
              <Caret focus={{ from: FOCUS_ADDRESS, until: ENTER }} />
            </Shown>
          </span>
        </div>
        <div className="relative flex-1">
          <SitePage name={projectName} />
          <Widget
            from={WIDGET_IN}
            until={RESET}
            openedAt={OPEN_WIDGET}
            selectedAt={SELECT}
            commentedAt={COMMENT}
          />
          <PinBox {...PIN} typedAt={TYPE_PIN} />
          <span data-target="rest" className="absolute top-3/4 left-3/5" />
        </div>
      </div>
    </SceneStage>
  );
}

type SitePageProps = {
  name: string;
};

function SitePage({ name }: SitePageProps) {
  return (
    <div className="flex h-full flex-col gap-6 px-5 py-4 @lg:px-8">
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1 truncate text-xs font-semibold">
          {name}
        </span>
        <span className="h-1.5 w-7 rounded-full bg-muted" />
        <span className="h-1.5 w-7 rounded-full bg-muted" />
        <span className="h-1.5 w-7 rounded-full bg-muted" />
      </div>
      <div className="flex flex-1 items-start gap-6">
        <div className="flex flex-1 flex-col items-start gap-3 @lg:pt-4">
          <span
            data-target="headline"
            className="relative flex w-full max-w-52 flex-col gap-2"
          >
            <span className="h-4 w-full rounded-sm bg-foreground/15" />
            <span className="h-4 w-3/4 rounded-sm bg-foreground/15" />
            <SelectionCorners />
            <CommentFlag from={COMMENT + 60} until={RESET} />
          </span>
          <span className="mt-1 h-2 w-3/5 rounded-full bg-muted" />
          <span className="h-2 w-2/5 rounded-full bg-muted" />
          <span className="mt-1 h-6 w-20 rounded-sm bg-foreground/15" />
        </div>
        <span className="hidden h-40 flex-1 rounded-md bg-muted @lg:block" />
      </div>
    </div>
  );
}

/** Around the element that the cursor is about to press. */
function SelectionCorners() {
  return (
    <Shown
      from={COMMENT - 420}
      until={COMMENT + 60}
      className="absolute -inset-1.5"
    >
      {[
        "top-0 left-0 border-t-2 border-l-2",
        "top-0 right-0 border-t-2 border-r-2",
        "bottom-0 left-0 border-b-2 border-l-2",
        "right-0 bottom-0 border-r-2 border-b-2",
      ].map((corner) => (
        <span
          key={corner}
          className={`absolute size-2.5 border-foreground ${corner}`}
        />
      ))}
    </Shown>
  );
}
