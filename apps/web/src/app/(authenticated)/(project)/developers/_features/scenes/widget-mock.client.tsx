"use client";

import {
  AudioLines,
  List,
  MessageSquare,
  SlidersHorizontal,
  SquareDashedMousePointer,
  X,
} from "lucide-react";
import { FADE, type Span } from "../../_helpers/scene-timeline";
import { Popped, Pressed, Shown } from "./scene-parts.client";

const PIN = ["K", "7", "M", "2"];
const PIN_PACE = 160;

type PinBoxProps = Span & {
  /** When the first character is typed. */
  typedAt: number;
};

export function PinBox({ from, until, typedAt }: PinBoxProps) {
  return (
    <>
      <Shown
        from={from}
        until={until}
        className="absolute inset-0 bg-foreground/15 dark:bg-background/60"
      />
      <div className="absolute inset-0 grid place-items-center">
        <Popped
          from={from}
          until={until}
          className="relative w-52 border bg-popover p-4 shadow-lg"
        >
          <X className="absolute top-2.5 right-2.5 size-3 text-muted-foreground" />
          <span className="block text-xs font-semibold">Enter your PIN</span>
          <span className="block text-muted-foreground">
            The 4 characters you were sent.
          </span>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {PIN.map((character, index) => {
              const at = typedAt + index * PIN_PACE;
              const isLast = index === PIN.length - 1;
              return (
                <span
                  key={character}
                  className="relative grid h-10 place-items-center border border-input text-sm font-semibold"
                >
                  <Shown
                    from={index === 0 ? from : at - PIN_PACE}
                    until={isLast ? until : at}
                    className="absolute -inset-px border-2 border-primary"
                  />
                  <Shown from={at - FADE / 2} until={until}>
                    {character}
                  </Shown>
                </span>
              );
            })}
          </div>
        </Popped>
      </div>
    </>
  );
}

const TILES = [
  { label: "Speak with AI", icon: AudioLines },
  { label: "Select component", icon: SquareDashedMousePointer },
  { label: "List changes", icon: List },
  { label: "Settings", icon: SlidersHorizontal },
] as const;

type WidgetProps = Span & {
  /** When its button, and then "Select component" in its menu, is pressed. */
  openedAt: number;
  selectedAt: number;
  /** When the comment is there. */
  commentedAt: number;
};

/** The button in the corner of the site, and the menu it opens. */
export function Widget({
  from,
  until,
  openedAt,
  selectedAt,
  commentedAt,
}: WidgetProps) {
  return (
    <>
      <Popped
        from={openedAt + 40}
        until={selectedAt + 60}
        className="absolute right-3 bottom-14 grid w-40 grid-cols-2 gap-1.5 border bg-popover p-2 shadow-lg"
      >
        {TILES.map(({ label, icon: Icon }) => {
          const tile = (
            <>
              <Icon className="size-4" />
              <span className="text-[9px] leading-3 font-medium">{label}</span>
            </>
          );
          const className =
            "relative flex h-15 flex-col items-center justify-center gap-1.5 border px-1 text-center";
          return label === "Select component" ? (
            <Pressed
              key={label}
              at={selectedAt}
              target="select"
              className={className}
            >
              <Shown
                from={selectedAt - 280}
                until={until}
                className="absolute -inset-px border border-foreground/40 bg-foreground/5"
              />
              {tile}
            </Pressed>
          ) : (
            <span key={label} className={className}>
              {tile}
            </span>
          );
        })}
      </Popped>
      <Popped from={from} until={until} className="absolute right-3 bottom-3">
        <Pressed
          at={openedAt}
          target="widget"
          className="grid size-9 place-items-center bg-primary text-primary-foreground shadow-md"
        >
          <Shown
            from={from}
            until={openedAt}
            className="col-start-1 row-start-1"
          >
            <MessageSquare className="size-4" />
          </Shown>
          <Shown
            from={openedAt}
            until={commentedAt}
            className="col-start-1 row-start-1"
          >
            <X className="size-4" />
          </Shown>
          <Shown
            from={commentedAt}
            until={until + FADE}
            className="col-start-1 row-start-1"
          >
            <MessageSquare className="size-4" />
          </Shown>
        </Pressed>
      </Popped>
    </>
  );
}

/** What marks a comment on a site. It stands where its element was pressed. */
export function CommentFlag({ from, until }: Span) {
  return (
    <Popped from={from} until={until} className="absolute top-[60%] left-[70%]">
      <svg
        viewBox="0 0 24 28"
        className="absolute -bottom-px -left-[3.4px] h-6 w-[20.6px] max-w-none overflow-visible fill-destructive stroke-primary-foreground drop-shadow-sm [paint-order:stroke]"
        strokeWidth={2.5}
        strokeLinejoin="round"
      >
        <path d="M3 2.5a1 1 0 0 1 2 0V26a1 1 0 0 1-2 0zM4.5 3c3.2-1.7 6-1 8.7.2s5.6 1.6 8.8.1v11.4c-3.2 1.5-6 1.1-8.8-.1s-5.5-1.9-8.7-.2z" />
      </svg>
    </Popped>
  );
}
