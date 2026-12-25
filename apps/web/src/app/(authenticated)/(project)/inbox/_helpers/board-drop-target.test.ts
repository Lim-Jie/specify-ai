import type { DroppableContainer, Over } from "@dnd-kit/core";
import { describe, expect, it } from "vitest";
import { detectDropTarget, readDropColumnId } from "./board-drop-target";

function over(id: string, data?: Record<string, unknown>): Over {
  return {
    id,
    rect: { width: 0, height: 0, top: 0, left: 0, bottom: 0, right: 0 },
    disabled: false,
    data: { current: data },
  };
}

describe("readDropColumnId", () => {
  it("reads the column dropped on", () => {
    expect(readDropColumnId(over("resolved", { columnId: "resolved" }))).toBe(
      "resolved",
    );
  });

  it("reads the column a hovered card sits in", () => {
    expect(readDropColumnId(over("feedback-1", { columnId: "decision" }))).toBe(
      "decision",
    );
  });

  it("returns null without a target or a column", () => {
    expect(readDropColumnId(null)).toBeNull();
    expect(readDropColumnId(over("feedback-1"))).toBeNull();
    expect(readDropColumnId(over("feedback-1", { columnId: 3 }))).toBeNull();
  });
});

describe("detectDropTarget", () => {
  function box(left: number, top: number, width: number, height: number) {
    return {
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
    };
  }

  // Two columns of the board at 1440px: New with a card, Decision empty.
  const rects = {
    new: box(272, 238, 276, 742),
    decision: box(564, 238, 276, 742),
    card: box(281, 456, 258, 96),
  };
  const columnOf = { new: "new", decision: "decision", card: "new" };

  function detect(
    collisionRect: ReturnType<typeof box>,
    pointerCoordinates: { x: number; y: number } | null,
  ) {
    const ids = ["new", "decision", "card"] as const;
    return detectDropTarget({
      active: {
        id: "dragged",
        data: { current: undefined },
        rect: { current: { initial: null, translated: null } },
      },
      collisionRect,
      droppableRects: new Map(ids.map((id) => [id, rects[id]])),
      droppableContainers: ids.map(
        (id): DroppableContainer => ({
          id,
          key: id,
          data: { current: { columnId: columnOf[id] } },
          disabled: false,
          node: { current: null },
          rect: { current: rects[id] },
        }),
      ),
      pointerCoordinates,
    })[0]?.id;
  }

  const overDecision = box(573, 456, 258, 96);

  it("targets an empty column under the pointer, not a card of the next one", () => {
    expect(detect(overDecision, { x: 702, y: 500 })).toBe("decision");
  });

  it("targets the closest card of the column under the pointer", () => {
    expect(detect(box(281, 480, 258, 96), { x: 410, y: 520 })).toBe("card");
  });

  it("falls back to the closest corners without a pointer", () => {
    expect(detect(overDecision, null)).toBe("card");
  });
});
