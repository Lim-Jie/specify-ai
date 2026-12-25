import {
  closestCorners,
  type CollisionDetection,
  type DataRef,
  pointerWithin,
} from "@dnd-kit/core";
import { BOARD_COLUMNS } from "./board-columns";

// A drop lands on a column or on one of its cards, and both carry the column.
export function readDropColumnId(over: { data: DataRef } | null) {
  const columnId: unknown = over?.data.current?.columnId;
  return BOARD_COLUMNS.find(({ id }) => id === columnId)?.id ?? null;
}

/**
 * The column under the pointer, then the closest of its cards. The corners alone
 * would pick a card of the next column over an empty column, whose own corners
 * are far apart. Without a pointer, as on the keyboard, they decide alone.
 */
export const detectDropTarget: CollisionDetection = (args) => {
  const [hovered] = pointerWithin(args);
  const columnId = readDropColumnId(
    args.droppableContainers.find(({ id }) => id === hovered?.id) ?? null,
  );
  return closestCorners({
    ...args,
    droppableContainers: columnId
      ? args.droppableContainers.filter(
          (container) => readDropColumnId(container) === columnId,
        )
      : args.droppableContainers,
  });
};
